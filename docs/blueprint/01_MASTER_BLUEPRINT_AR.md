# CHECKMATE ATELIER
## Master AAA Production Blueprint — الإصدار 1.0
**تاريخ:** 18 ديسمبر 2026  
**حالة الوثيقة:** مواصفات إنتاج وتصميم مقترحة؛ ليست لعبة منفذة أو نتيجة اختبار.  
**الاسم مؤقت** ويجب التحقق من العلامة التجارية قبل النشر.

> الرؤية: استوديو شطرنج رقمي أصلي يجعل كل مباراة درساً قابلاً للقياس، ويحوّل المعرفة إلى مهارة يستطيع اللاعب نقلها إلى موقف جديد، داخل تجربة لعب جميلة وسريعة وواضحة.

## 0. عقد المشروع
- المنتج: لعبة شطرنج كاملة + أكاديمية تكيفية + محاكاة خصوم + استوديو تحليل شخصي. ليست مكتبة فيديوهات أو نسخة من واجهة منافس.
- الجمهور: من يعرف القطع لأول مرة إلى اللاعب التنافسي المتقدم؛ وضع احترافي لا يستعرض الشرح أثناء التفكير.
- أول إصدار: الحاسوب والمتصفح والهاتف (تصميم responsive؛ تطبيق قابل للتثبيت لاحقاً). العربية الافتراضية، الإنجليزية، والتركية اختيارياً؛ ترجمات كاملة وتنسيق RTL. لا عكس إحداثيات الرقعة بسبب RTL.
- الجودة = قواعد بلا تنازلات، استجابة للمدخلات، جودة المحتوى، شرح صادق، إمكانية الوصول، حماية خصوصية، بصريات أصلية. AAA هنا هدف إنتاج، لا ادعاء حصولنا على الجودة قبل الاختبار.
- هدف تجريبي: ارتفاع مهارة النقل إلى مباريات غير مدروسة لكل ساعة تدريب، وليس زيادة وقت الشاشة أو وعد بمعدل Elo.
- الإصدار الأول بلا دردشة عامة، اقتصاد عملات، صناديق حظ، إعلانات تعطل التدريب، أو ميزات تعتمد على أصول غير مرخصة.
- التمييز: تقييم داخلي للتدريب؛ تصنيف لعب إنترنت; تصنيف FIDE مختلف، ولا تحويل ثابت بينها.

## 1. الركائز العلمية والقرارات
| دليل | الاستنتاج المنتج | حد الاستنتاج |
|---|---|---|
| Southwick وآخرون 2026، 44,213 لاعباً، ارتباط التعلم الموجه بكفاءة 3.61× مقارنة باللعب [S1] | وقت مخصص للدروس والتحليل، لا جلسة لعب متكررة فقط | دراسة رصدية؛ لا سببية ولا معدل نقاط مضمون |
| Charness وآخرون 2005 [S2] | الدراسة الجادة الفردية والمهام الصعبة المناسبة والارتجاع | استرجاع ذاتي وارتباط، ليس وصفة نسب زمنية |
| Gobet & Campitelli 2007 [S3] | المنهج يتكيف ولا يضع سقفاً زمنياً موحداً للوصول إلى مستوى | تفاوت كبير؛ لا وعد بلقب أو مستوى |
| Dunlosky وآخرون 2013 [S4] | استدعاء نشط ومراجعة متباعدة، واختبار انتقال على أمثلة جديدة | الدليل عام؛ الفترات ومعايير الشطرنج بحاجة اختبار |
| Maia 2020 [S5] | اختبار نماذج اختيار نقلات بشرية حسب المستوى، بدل أخطاء عشوائية فقط | دقة توقع نقلة لا تثبت جودة المباراة أو تحسن الطالب |
| FIDE Laws [S6] | محرك قوانين مستقل مع فصل قواعد المنافسة عن تسهيلات التدريب | تطبيق الإنترنت له سياسة زمن/انقطاع واضحة منفصلة |
| Stockfish [S7] | مرجع قوي لتحليل المرشحات والتقييم | لا تساوي قيمة المحرك احتمالاً دقيقاً للفوز بشرياً؛ رخصة GPLv3 |

**قواعد مشتقة، ليست نتائج علمية مثبتة:** نافذة مراجعة 1/3/7/14/30 يوماً كبداية؛ هدف 75–85% نجاح دون تلميح في التدريب؛ انتقال عند 80% في اختبار جديد مع دليل تطبيق. تعدّل بالبيانات. لا يُفهم «3.61×» على أنه وعد بالتطور الفردي.

## 2. حلقة اللعب والتعلم الرئيسية
1. عند أول دخول: اختيار «تعلم من الصفر» أو «أعرف القواعد» أو «لاعب تنافسي»، زمن يومي واقعي، اختبار اختياري.
2. تشخيص تفاعلي 15–25 دقيقة بحد أقصى، مع خيار المتابعة لاحقاً: قواعد/تهديدات/حساب/نهايات/تقييم/افتتاحيات ومباراة قصيرة عند الحاجة. لا تصنيف رقمي جازم من عينة صغيرة.
3. لوحة اليوم: الهدف الواحد ذي الأولوية + مدة واضحة + «ابدأ الجلسة»؛ يمكن دخول اللعب مباشرة.
4. درس تفاعلي: موقف ← محاولة قبل الشرح ← سبب بصري ← خطوة تالية ← تمرين مشابه ← تمرين مختلف غير معلن النمط.
5. مباراة ذات هدف (مثلاً المحافظة على القطع): خصم مناسب، لا مساعدة في وضع التقييم.
6. تحليل ذاتي قبل المحرك: اللاعب يختار اللحظات الحرجة ويقترح مرشحاته.
7. محرك يراجع، يعرض 1–3 أسباب مهمة لا كل هفوة، ويقدم مساراً بديلاً قابلاً للعب.
8. توليد تمرين من الخطأ بمراجعة آلية وتدريسية، إضافة إلى دفتر الأخطاء؛ استحقاق مراجعة.
9. اختبار انتقال لاحق، تحديث تقدير الثقة والمهارة، اختيار الجلسة التالية.

**تعريف جلسة ناجحة**: دليل تعلم واحد على الأقل أو مباراة وبطاقة تحليل، وليس مجرد فتح الشاشة. اللاعب يمكنه ترك الجلسة والمتابعة من نفس الوضع. يوم الراحة خيار إيجابي بلا عقاب.

## 3. أوضاع المنتج
| الوضع | الهدف | المساعدة | احتساب |
|---|---|---|---|
| Academy | درس بتسلسل مسبق | تدريجية، محاولة أولاً | تقدم منهج |
| Drill Lab | تدريب مهارة/موضع اختبار | تلميح اختياري مسجل | إتقان منفصل عن السرعة |
| Sparring | مباراة تدريبية مع شخصية بشرية المحاكاة | قبل/بعد؛ اختيار أثناء لعب غير مصنف | لا تصنيف تنافسي |
| Scenario Arena | اللعب من FEN وهدف محدد | حسب تحدي، إعادة | نجاح الانتقال |
| Play Classical | مباراة AI أو محلية بزمن | ممنوعة في التقييم | تصنيف محلي منفصل |
| Online Ranked | لعب PVP في مرحلة لاحقة | لا تقييم ولا تلميحات ولا محرك | تصنيف حقيقي داخل المنصة |
| Review Studio | تحليل أخطاء، فروع، دفتر | مسموحة بعد نهاية المباراة | بيانات المهارة |
| Library | أرشيف درس/افتتاح/نهاية | استكشاف | تتبع التعلم |
| Tournament Lab | محاكاة جولات/ضغط زمن | لا مساعدة أثناء اللعب | سجل تدريب فقط |

وضع «تعلّم القواعد» لا يقود اللاعب إلى Ranked قبل إتمام أساسياته اختيارياً؛ يمكن للخبير تخطي المسار. لا يصنف اللعب ضد AI كترتيب PVP.

## 4. تصميم المنهج والتقدم
خريطة مهارات directed acyclic graph. كل عقدة لها معرف ثابت، متطلبات، أهداف سلوكية، أصول، أمثلة، تمارين بلا تلميحات واختبار جديد، حدود الإتقان، دليل انتقال، وإعادة مراجعة. لا نقفل الدروس غير الأساسية أو نُجبر لاعباً قوياً على إعادة المبتدئ؛ اختبار تخطي واضح.

| نطاق استرشادي لا بوابة ثابتة | محاور أساسية |
|---|---|
| تأسيس | حركة القطع، الأخذ، الكش، الحظر، التبييت، en passant، الترقية، المات والتعادل، قطعة معلقة، مات وزير/رخ |
| ناشئ | الكش/الأخذ/التهديدات، فحص رد الخصم، شوكة وتثبيت وسيخ، مات صف خلفي، مبادئ الافتتاح، ملك وبيادق |
| متوسط | اكتشاف وهجوم مزدوج، إزالة/تشتيت/تحميل زائد، نقلة وسيطة، حساب تفرع، مبادئ الرخ والنشاط، بنية البيادق، تحويل التفوق |
| متقدم | قرار التبادل، نقاط ضعف، مربع ارتكاز، اختراقات، أزواج الفيلة، نهايات Lucena/Philidor، دفاع، خطط نموذجية، حساب متعدد المرشحات |
| تنافسي | الوقاية، خلق ضعفين، توازنات ديناميكية، نهايات استراتيجية، افتتاحيات بعمق مناسب، إعداد خصم، إدارة البطولة |

أهداف قابلة للاختبار:
- F02: يحدد 12 تهديداً في 15 وضعية غير مألوفة دون تلميح.
- T03: يكتشف شوكة حصان في وضعية مختلطة لا تحمل اسم النمط؛ يثبت أن أفضل رد للخصم لا يمنع المكسب.
- C02: يقارن مرشحين ويحدد رد الخصم الأقوى؛ لا يحصل على إتقان من تخمين الحركة الصحيحة.
- E02: يطبق مات الملك والرخ مرتين من بدايتين مختلفتين ضد دفاع قانوني خلال 25 نقلة، بعد التعلم.
- S02: يجد النقلة لتحسين أسوأ قطعة، ويختار سبباً صحيحاً من أدلة وضعية محددة؛ ليست كل وضعية ذات جواب واحد.
- O02: يجيب لماذا تطورت القطعة في موضع من الإيطالية، ثم يتصرف عندما يلعب الخصم خارج الخط.
- X01: ينقل المهارة إلى 3 مباريات مستقلة على الأقل؛ الدليل مقيد بتوافر فرص تطبيق حقيقية.

الملف 02 يقدم Seed قابل للتوسع، ليس كل المنهج النهائي.

## 5. نموذج المتعلم والخطة التكيفية
لكل مهارة: attempts, unaided_correct, hints_used, error_tags, duration_active, difficulty, last_seen, next_due, transfer_opportunities, transfer_successes, evidence_count, confidence. حقلي training_rating وcompetitive_rating منفصلان. سجل محاولات append-only مع idempotency؛ الحساب من الأحداث.

### خوارزمية أولية قابلة للاختبار
- ابدأ بمعلمات Beta(2,2) لكل مهارة؛ ليست درجة مهارة معايرة قبل الاختبار.
- الدليل غير المساعد في وضعية جديدة: نجاح +1 إلى alpha، فشل +1 إلى beta. إذا السؤال يختبر حفظاً لا انتقالاً يسجل في الاسترجاع، لا في اختبار الانتقال.
- التلميح أو مشاهدة الحل: لا يرفع mastery؛ تسجيل منفصل؛ إعادة باستقلال بعد تأخير.
- صعوبة مناسبة: تمارين جديدة تحقق احتمال نجاح تقديري 0.75–0.85 في التدريب (نطاق مستهدف). الصعوبة نفسها تُعاير تجريبياً بحسب زمن الحل والنجاح، لا بمجرد عمق Stockfish.
- المهارة متعددة الوسوم؛ يحدد الدرس primary_skill؛ لا يضاعف الإنجاز على جميع الوسوم. دليل مباراة لا يدخل تلقائياً Beta قبل التحقق من فرصة التطبيق.
- حالة: unknown → developing → proficient → maintenance؛ اقتراح الإتقان عند ≥10 أسئلة جديدة مستقلة + ≥80% نجاح آخر 10 دون تلميح + اختبار انتقال منفصل ≥4/5، وثقة معقولة؛ الاحتفاظ دليل مؤجل. إذا لم توجد فرص تطبيق في المباريات تظل «بانتظار دليل لعب».
- تحذير: Beta يستخدم لعرض الثقة وعدم اليقين، وليس بوابة رقمية إضافية وهمية. يمكن إخفاء رقم المهارة للمبتدئ.
- نسيان/فشل المراجعة لا يمحو إنجازاً؛ يرفع أولوية الاسترجاع.
- priority = 0.35*weakness + 0.25*due + 0.20*recurrence + 0.10*goal_match + 0.10*prerequisite_value، كل عامل 0..1؛ وزن مبدئي، يراقب انحياز تكرار المحتوى.
- اختيار أولوية واحدة أساسية، ≤2 مهارات ثانوية؛ حصة 15–25% مسائل مختلطة/نقل. حصة مراجعة مستحقة، ثم تعلم جديد إذا يسمح الوقت. منع تكرار نفس FEN أو عائلة متطابقة في مجموعة الاختبار.
- التدرج في التلميحات: توجه للمربع/القطعة ← نوع التهديد ← مرشح أو سؤال ← تنفيذ وشرح، لا تقديم الإجابة مباشرة. لا تلميح متاح في الاختبار المستقل.

### الوقت: ميزانية لا عقوبة
منهج أسبوعي افتراضي لمن يعرف القواعد (قابل للتغيير): 25% لعب جاد، 25% تحليل، 20% تكتيك وحساب، 15% نهايات، 10% دروس/استراتيجية، 5% افتتاحيات بسيطة. ليس وصفة بحثية نهائية. لا تفرض قطع مباراة عند انتهاء الدقيقة المحددة.
- 30 د: 5 مراجعة + 15 تدريب + 10 درس/نهاية؛ أيام مخصصة للمباراة والتحليل. 
- 60 د: 10 مراجعة + 20 محور + 30 تطبيق/تحليل أو إكمال جلسة سابقة.
- 90 د: أيام مباراة 15+10 ثم مراجعة (الوقت الفعلي متغير)، وأيام تدريب 15+30+25+20.
- إعادة جدولة أسبوعية بعد اختبار جديد؛ مراجعة خاصة لمن يفشل ثلاث مرات؛ تخفيف العبء وتغيير الشرح لا مجرد تكرار.
- المستخدم يرى سبب الاختيار: «تكرر فقدان القطع في 3 مباريات، هذه 6 أوضاع مشابهة ولكن جديدة».

## 6. معمل المحاكاة: خصوم يقربون التفكير البشري
### الفصل المعماري
- Rules Core: الحكم الوحيد للنقلة القانونية والنتيجة.
- Evaluation Engine: Stockfish، تحليل محدود الموارد، MultiPV وWDL عند توافرهما، نسخة وإعدادات منشورة. محرك تحليلي لا يقترح أثناء ranked.
- Opponent Policy: اختيار نقلة قانونية حسب مستوى/سلوك مستقل. المرحلة الأولى حتمي قابل للإعادة مع softmax وقيود؛ لاحقاً نموذج Maia أو بديل مرخص بعد فحص الحقوق والموارد.
- Coaching Engine: تفسير مستند إلى الوقائع لا استنتاجات خيالية؛ لا يقرر شرعية الحركة.
- Calibration Lab: اختبارات ضد مجموعات بشرية بموافقات وحقوق مناسبة؛ لا تدعي Elo مطابقاً لـFIDE.

### خصائص ملفات الخصوم الأصلية
- Mira — المتعلمة: ترى الأخذ والكش غالباً؛ تفوت بعض الردود، تفضل تطويراً طبيعياً.
- Nadir — التكتيكي: يختار مرشحات forcing مع حساسية للتضحية ومبادرة؛ ليس مجبراً على الهجوم كل نقلة.
- Lina — البناء الهادئ: يفضل بنية صحية وقطعاً نشطة وخطط طويلة.
- Rowan — المدافع: يحسب التهديدات ويبحث عن تبادل أو دفاع مناسب.
- Sable — المنافس المتوازن: استقرار عالٍ، مرشحاته أشبه بالمتقدم.
الأسماء والسمات خيالية؛ لا تنسب لشخصية حقيقية أو تقلد أساتذة مشهورين. لكل ملف skill_band داخلي، phase_bias, tactical_awareness, position_risk, time_profile, seed. خمس شخصيات لا تعني خمس درجات ثابتة؛ نطاقات قابلة للمعايرة.

### سياسة اختيار نقلة محاكاة
1. تحقق من FEN والحركات القانونية عبر Rules Core. لا حركة عند game over.
2. أنشئ توزيع مرشحات من نموذج بشري إن توفر ومن تحليل متعدد المرشحات، مع مرشحات بشرية طبيعية قد يغفلها MultiPV.
3. لكل حركة احسب log-probability البشرية أو تقدير heuristic، قيمة المحرك من منظور اللاعب، ميزات موضوعية مثل التهديد ونشاط القطع، ومخاطرة اختيار.
4. sample من توزيع مستقر softmax(logP + style_adjust - weakness_penalty) باستخدام seed قابل للتكرار. امنع أخطاء غير واقعية بحسب corpus، ولا تفرض أن المحرك يتعمد خسارة قطعة دورياً. لا تمنع جميع أخطاء الإنسان.
5. زمن المحاكاة conditional على المرحلة، تعقيد القرار، زمن الساعة المتبقي، عامل شخصية؛ لا تجعل اللاعب ينتظر زمناً مزيفاً طويلاً في التدريب. زمن التفكير غير معروض كحالة نفسية حقيقية. خيارات Instant/Realistic.
6. في Tactical Drill / نهاية إجبارية يُستخدم مدافع موثوق لتعظيم المقاومة لا خصم ضعيف عشوائي.
7. خصم تدريبي يظل ثابت الشخصية داخل المباراة. الصعوبة تتغير بين المباريات فقط ما لم يختار اللاعب وضع تدريبي معلن.
8. سجّل model version، seed، إعدادات nodes/depth، clock mode، moves، سبب الاختيار الحسابي لأغراض QA. لا تُكشف أثناء التقييم.

### معايرة علمية
مقارنة عدة مستويات مقابل (أ) Stockfish محدود القوة (ب) محرك عمق منخفض (ج) سياسة بشرية؛ عينات مواضع/مباريات مفصولة train/test بحسب المباراة واللاعب. مؤشرات: top-k move prediction، توزيع الخسارة في WDL/centipawns بحسب المرحلة، معدل أخطاء قطعة، تنوع الافتتاح، توزيع التفكير، نسب نتيجة ضد درجات مختلفة، تتابع أخطاء وعدم تكرار نمط آلي دوري. اختبار مدربين blind؛ لا نطلب محاكاة بشرية بنسبة وهمية. Pilot لكل فئة مع توثيق bootstrap CI وحجم العينة. احتفظ بمخرجات raw. قبول أولي مشروط بتحسن تشابه توزيعات الأخطاء ضد baseline، مع صفر حركات غير قانونية. لا تدّع «مثل 1600» قبل معايرة على المنصة.
 
## 7. استوديو الشرح: من تقييم إلى فهم
### تحليل بعد المباراة
- Timeline تفاعل رقعة كاملة، تعليقات SAN، variations، عداد نقلات، قفز للحظة الحرجة. تبقى أولاً صفحة سؤال ذاتي (أين أخطأت؟ ما الخطة؟).
- احسب قيمة قبل وبعد النقلة بالنسبة إلى الطرف نفسه، مع flip صحيح؛ لا تعرض مقارنة cp بدون ضبط منظور أو mate. mate منفصل، لا يحول إلى رقم ضخـم وهمي. WDL مرتبط بنموذج المحرك والإعدادات وليس فرصة فوز شخصية.
- تحليل على مرحلتين: preview لكل النقـلات بميزانية محدودة، refinement للمواقف الحرجة؛ المهام قابلة للإلغاء، لا ظهور PV من وضع قديم.
- اكتشاف النمط هندسياً: خطوط الهجوم، pinned piece، hanging material، king safety، pawn structure. تحقق من كل ادعاء وحركة. محرك يحسب PV، rules يعيد التحقق، طبقة شرح تأتي بعدهما.
- إخراج البطاقة: ماذا حدث؟ لماذا يهم؟ فكر في بديل؟ جربه. أحسن نقلة ليست دائماً الوحيدة؛ تقبل بدائل مكافئة، مع هامش محسوب ومراجعة إن كان التقييم غير ثابت.
- إذا كان الدليل المحركي غير حاسم: «أحتاج تحليلاً أعمق» أو «عدة خيارات معقولة»، لا حكم قاطع. الشرح يبدأ من مفهوم اللاعب، لا سيل سنتمترات آلية.
- مولد لغوي اختياري: يستقبل facts structured (FEN، legal_moves، PV، attack map، motif evidence)، لا يكمل SAN من الذاكرة. output schema + validation؛ كل سهم من حركة مثبتة. عند فشل التحقق استخدم قوالب.
- لا يصنف الأخطاء التكتيكية تلقائياً بلا evidence. سمح للاعب بالإبلاغ والتصحيح.

### مثال حقيقي صغير
FEN: 7k/8/8/8/8/8/8/K5R1 w - - 0 1. هدف التمرين ليس أن هذه وضعية مات بنقلة واحدة؛ تعليم آلية حصر الملك بالرخ والملك، ومحاكاة دفاع قانوني. لا يعرض هذا المثال حركة نموذجية قبل اعتماد المحرك والمدرب؛ ليس سؤال جواب وحيد. قِس قدرة المتعلم على تضييق المنطقة مع تقريب الملك.
مثال شرح عام: «بعد نقلة الحصان أصبح يهاجم مربعين. افحص هل إحدى القطعتين محمية، ثم احسب أفضل رد للخصم». تعرض الرقعة الأسهم الصحيحة فقط بعد التحقق.
 
### بناء تمرين من مباراة
extract critical FEN + side to move + source game ID + original move + legal alternatives + reevaluation + motif tags + learning objective. منع إدراج وضعية بعامل tactically ambiguous في مسألة جواب وحيد؛ استخدم موقف «اختر خطة» متعدد الإجابات. خزّن سياق الخصم والساعة عند السماح؛ أزل هوية الخصم من التصدير العام. لا تسرب محتوى الاختبار من درس مطابق.

## 8. قواعد اللعب الداخلية
- تمثيل ثابت للرقعة: ملفات a–h وصفوف 1–8، FEN/UCI/SAN/PGN، side to move، castling rights، en passant، halfmove/fullmove، سجل الحقوق والتكرار؛ FEN وحده لا يحمل تاريخ التكرار.
- عد قانوني للنقلات بما يشمل self-check، pins، castling through check، rook moved/returned، underpromotion، en passant exposing check. المات/الردب/الموقف الميت بدقة؛ لا تخلط «insufficient material» heuristic مع كل المواقف الميتة.
- قواعد FIDE المرجعية: المطالبة بالتعادل عند تكرار ثالث أو 50 نقلة وفق الشروط، تلقائي عند الخامس أو 75 نقلة (مع أولوية المات)، وضع ميت، اتفاق، استسلام. في Flag fall افحص إمكانية المات بأي سلسلة قانونية، لا فقط عدد القطع.
- أوضاع تدريب قد تسمح Undo وTakeback وhint، لكنها معلنة، ولا تمنح تقييم لعب تنافسي.
- الساعة: monotonic time، Fischer increment وBronstein delay إن دُعم، البدء/الانتهاء الذري، تأكيد نقلة على الوضع الحالي؛ ساعة الخادم authoritative في online. سياسة الانقطاع/lag وضوح؛ لا يعاد إنشاء وقت من timestamp العميل.
- تقاليد FIDE على الرقعة (touch-move والتحكيم) لا تُدّعى مساواتها تلقائياً لتفاعل الويب. وثق سياسة claim وpre-move والاتصال.
- حفظ كامل للتاريخ وsnapshot checksum وversion، استئناف بعد إغلاق مفاجئ، تصدير PGN مع tags وvariations/comments عند الدعم.
- استيراد PGN غير صالح: رسالة محددة عن رقم النقلة، لا ملف مكسور بصمت. حدود حجم وعمق الشجرة، حماية من إدخال غير موثوق. 
- فصل Input intention عن legal committed move: للنقرة والسحب واللمس ولوحة المفاتيح نفس المنطق. عرض العناصر المتحركة ليس مصدر الحقيقة. 

## 9. UX: مسارات كاملة لا واجهات معزولة
| الشاشة | المهمة الأولى | الإجراء الرئيسي |
|---|---|---|
| Welcome/Onboarding | تحديد وضع ومستوى ووقت | ابدأ التشخيص أو تخطَّ |
| Today | معرفة ما ينبغي فعله الآن | ابدأ التمرين المقترح |
| Academy Map | رؤية تسلسل المهارات | تابع العقدة ذات الأولوية |
| Lesson Player | الفهم بالمحاولة | جرب على الرقعة |
| Drill Lab | حل سؤال مستقل | نفذ النقلة / أكد إذا لزم |
| Match Setup | اختيار الخصم والزمن والنمط | ابدأ |
| Live Match | اللعب بوضوح وهدوء | حركة القطعة |
| End Screen | النتيجة والانطباع والتالية | حلل المباراة |
| Self-Review | تذكر الخطأ واقتراح بديل | تحقق من التحليل |
| Review Studio | رؤية اللحظات المهمة | جرّب البدائل |
| Error Notebook | مراجعة الأخطاء المستحقة | ابدأ مجموعة مراجعة |
| Endgame Lab | اللعب حتى الهدف لا حفظ الحل | ابدأ الوضع |
| Opening Studio | تعلم الفكرة مع نقلات مرجعية | تدرب على فرع |
| Progress | دليل مهارة وتغيرها | افتح المهارة الضعيفة |
| Tournament Lab | إعداد جولة/وقت | ابدأ الجولة |
| Accessibility/Settings | تحكم في الحركة، الصوت، التباين، لغة | تطبيق |
| Offline/Recovery | الشبكة انقطعت، إعادة تحميل | استأنف / صدّر |
| Content Editor (staff) | مراجعة درس ونمط ودليل | اعتماد نسخة |

تخطيط سطح مكتب: شريط تنقل رفيع، رقعة مركزية، منطقة حالة وساعة مرتبطة باللاعب، لوحة جانبية مرنة. عند 360px تظهر الرقعة بعرض الجهاز، الساعة والوضع أعلاها، أزرار أسفلها، سجل النقلات والشرح في تبويبات قابلة للفتح، لا scrolling أفقي. منطقة النقر لا تزال ≥44 CSS px للعناصر غير مربعات الرقعة على الهاتف حيث أمكن. لوحة المفاتيح: arrows لتنقل المربعات، Enter/Space للتحديد والتنفيذ، Esc إلغاء؛ قارئ الشاشة يعلن المربع والقطعة واللون، legal target عند اختيار. الواجهات العربية RTL لكن الصفوف والأعمدة LTR بثبات.
اللوحة لا تتحول إلى collage أو نافذة فيديو أثناء اللعب. التفاصيل في شاشة التحليل فقط، لا رفع عبء الإدراك.
 
## 10. Art Direction: «Ember & Ivory Atelier»
عالم استوديو شطرنج عصري فاخر؛ فحم مزرق، عاج دافئ، خشب قاتم، ضوء نحاسي محدود، لمعة غير متكلفة. لا شخصيات من أعمال قائمة، ولا استنساخ واجهة منافس. الألوان الخاصة بالمربعات تظل عملية ومقروءة.
- الخلفية #101821، سطح #18232E، طبقة #223142، نص #F3EEE4، ثانوي #B9C5CF، accent نحاسي #D4A76F، تركيز فيروزي #78DCC8، نجاح #70D3A1، خطأ #FF8D8D. لوحة لعب #E7D5B8/#678077؛ بديل تباين عالٍ #F1EBD8/#4B665D؛ تحقق من التباين فعلياً.
- خطوط مقترحة: Noto Sans Arabic (Arabic), Inter أو Noto Sans (Latin) مرخصة بعد مراجعة. أرقام ساعة tabular؛ SAN monospace اختياري. RTL كامل واختبار نص طويل تركي.
- شبكة 8pt؛ radius 12–18؛ shadow خفيف؛ حافة subtle؛ 32–40 عنوان شاشة، 16–18 نص، 14 ثانوي؛ لا نص أصغر من 12 للأهمية. 
- القطع 2D أولاً: أشكال مميزة بوضوح (فارس منحني، تاج وزير، شق فيل، رخ crenellated). رسم أصلي باشتقاق silhouette أولا، ثم تفاصيل minimal، نسختان لونيتان لكل شكل، حقوق ملكية وتوثيق. حافظ على إدراك القطعة عند 32px، عرّف texture بحذر. توفير نمط monochrome عالي التباين.
- وضع 3D اختياري فقط بعد اجتياز 2D: كاميرا شبه علوية fixed، orthographic/perspective محدود، نفس هندسة الرقعة والإحداثيات، baked soft shadows؛ لا حجب مربعات أو اختلاف hit-test؛ disable on low-end. أصول: ستة أشكال base GLB لكل مادة ivory/ebony، PBR، LOD إن أثبت profiling ضرورة؛ pivots في مركز القاعدة، 1 unit = عرض مربع، mesh QA. لا تدّعي مواد 4K ضرورة للوحة صغيرة. جودة silhouette أهم من عدد polygons.
- الحركة: 120–180ms نقلة، 150–220ms انتقال واجهة، ≤250ms أخذ، خيار إيقاف. ساعات لا تعتمد على مدة animation. الاشارة للانتقال غير مصطنعة. لا اهتزاز/zoom مؤثر على الأداء.
- Sound: نقلة خشبية قصيرة، أخذ مختلف، check واضح غير مزعج؛ صوت اختياري، لا يحمل معلومة وحيدة؛ mono friendly وعند mute لا تضيع أي حالة.
- حزمة UI: buttons, piece tokens, clock, board squares, arrows, tags, sliders, modal, toast, skeleton, keyboard focus, graph, review cards. حالات hover/pressed/focus/disabled/loading/error/empty/offline. لا تعطيل متعمد للعب أثناء تحميل صور.
- معيار Contrast WCAG AA مستهدف؛ اللون + شكل/رمز/نص؛ لا «الأحمر وحده» يشرح الخطأ. دعم تقليل الحركة/مقياس النص. صوت وقراءة اختيارية وتعليقات مترجمة.

### لائحة مخرجات فنية
12 sprites قطع أساسية × 2 theme sets + monochrome؛ 2 رقعة وملمس اختياري؛ 5 رسومات رمزية أصلية للخصوم؛ 12 أيقونة مهارات؛ 8 رسوم حالة فارغة؛ 10 أصوات أساسية؛ 3 خلفيات جلسة؛ 12 components مع states؛ تصميم جميع الشاشات desktop/tablet/mobile. هذه أرقام backlog مقترحة، ليست أصولاً أُنتجت الآن.
المعاينة HTML توضح لوحة اليوم والمباراة والتحليل والتعلم بطابع بصري واحد. Unicode قطع مؤقتة في المعاينة فقط. مواصفات رسم نهائي منفصلة في الملف 03.

## 11. بنية تقنية موصى بها (Web-first)
**قرار قابل للتغيير**: TypeScript + React UI + Canvas/SVG أو DOM للرقعة 2D، PWA offline، Worker للمحرك، backend Node/TS أو Python حسب خبرة الفريق، PostgreSQL عند الحسابات. اختر stack واحداً بعد spike؛ لا تجبر SSR أو microservices قبل الحاجة. بديل Native/Game engine عندما يتطلب 3D أو توزيع المتاجر؛ طبقة rules/learning قابلة للنقل. 
- Chess Core (pure): legal moves, apply, undo, status, notation, perft, PGN parser. استخدم مكتبة مجربة بعد تحديد رخصتها والتحقق من شمول القانون؛ لا كتابة كل قوانين الشطرنج من الصفر بلا داع.
- Engine adapter: UCI lifecycle, init, ready, position, go nodes/depth/movetime, stop, timeout, restart. Worker/isolated process، queue priority (opponent move > feedback > analysis background)، cancellation generation ID. cache key position+engine hash+config+purpose؛ لا reuse نتائج مختلفة في depth/version.
- GameSession: state machine + reducer events. Persist append-only moves, absolute remaining clock snapshot at commit, outcome. Observers لا يعدلون اللعبة مباشرة.
- Learning: skills DAG, item repository, attempt classifier, scheduler, mastery, review due, explanation.
- Content: versioned bundles, permissions, separate author/reviewer, publish atomic, rollback. Offline fallback curated pack؛ مراجعات تحترم نسخ أسئلة قديمة.
- Storage: IndexedDB لنسخة web محلية، server sync queue (event UUID، optimistic version، retries)، export PGN وJSON، deletion account. البيانات الحساسة ليست مطلوبة لتشغيل offline.
- Online phase: WebSocket authoritative game server validates move/turn/sequence, clock and outcome; matchmaker, rating service, reconnect, authenticated sessions. لا تحليل متاح في live ranked من واجهة أو endpoint؛ رفض server-side. حماية abuse؛ مراجعة بشرية قبل اتهام الغش، لا تبن classifier وحيداً.
- Local worker أو server engine حسب جهاز المستخدم، سياسة compute واضحة. الهاتف منخفض الذاكرة: single thread إذا constrained، limit hash, fallback shallow preview. لا توقف الرقعة بسبب تحليل.
- Telemetry أولية privacy-first: training attempt, hint, session completion, game event, review, due served, transfer opportunity، latency/errors. موافقة telemetry الاختيارية، لا log نص خاص أو FEN لمباراة خاصة من دون موافقة عند التحليل عن بعد. حذف/تصدير البيانات. حماية الأطفال قبل تفعيل التواصل/الحسابات العامة.

### عقد واجهات مقترحة
- POST /v1/sessions/plan {budgetMin, goalIds, timezone, clientVersion}, response {planId, steps[], reasons[], estimate}.
- POST /v1/attempts {idempotencyKey, itemId, version, fenHash, moveUci, hintLevel, activeMs}; response {legal, verdict, evidence, reviewDue, nextStep}. Server لا يثق بالنجاح القادم من العميل.
- POST /v1/games {mode, tc, opponentPolicy, startFen, rulesetId} → gameId, seq=0, snapshot.
- WS move.intent {gameId, seq, uci, requestId}; move.committed {seq, fen, clocks, san, status}; rejection stale/illegal/not-turn. لا يتم retry duplicate committed.
- POST /v1/reviews {gameId, engineProfile} → jobId; GET /v1/reviews/{id} → state/criticalPositions/evidence; cancel.
- GET /v1/progress, GET /v1/reviews/due, POST /v1/export, DELETE /v1/account.
- كل endpoint versioned, authz، scopes, schema validation, limits, stable errors؛ بيانات actor وtimestamp من الخادم. API contract أمثلة وليست تنفيذ.

### State machines
- Match: setup → ready → active → promotionPending (محلي UI، الساعة مستمرة) → committed/active → terminal → reviewQueued → reviewed.
- Drill: ready → attempted → feedback → retry أو complete؛ hint action يسجل evidence_type؛ incorrect ليس legal rejection.
- Analysis: queued → preview → refine → complete/cancelled/failed؛ hash مطابق فقط.
- Sync: clean → dirty → uploading → clean/conflicted؛ export متاح عند التعارض. 

## 12. نموذج البيانات
| كيان | مفاتيح وحقول مهمة |
|---|---|
| User | id, locale, preferences, createdAt; privacy-consent version |
| Skill | id, prereqs[], taxonomy, title_i18n, objectives, level |
| LearningItem | id/version, mode, FEN, targetSide, primarySkill, solutions[], explanationEvidence, difficulty, familyId, provenance, reviewStatus |
| Attempt | UUID, itemVersion, startedAt, activeMs, moveSequence, hintsUsed, verdict, source, masteryEligible |
| SkillEvidence | skillId, learnerId, alpha,beta, transferCount, dueAt, confidence/version |
| Game | id, mode, ruleset, FEN start, players, tc, enginePolicy version, seed, status/result |
| MoveEvent | gameId, seq, UCI, SAN, resultingFenHash, whiteMs, blackMs, commitTs |
| Review | jobId, gameId, engineVersion/config, analysis[], evidence, status |
| ErrorCard | id, userId, originGame/ply, skillId, itemVersion, dueAt, interval, state |
| Rating | userId, poolId, rating, uncertainty, gamesCount, algorithmVersion (no AI contamination) |
| Asset | id/version, path, format, dimensions, license, author, source, checksum |
| Release | appVersion, schemaVersion, curriculumVersion, engineVersion, approvedAt |
أرقام الزمن UTC في السجل، timezone عرض فقط. لا حذف حدث دون تفعيل سياسة حذف بيانات الحساب أو anonymization الموثق. مهام migration قابلة للتراجع؛ اختبار ترقية البيانات قبل النشر.

## 13. ضمان المحتوى العلمي والتحريري
لا تعتمد أسئلة المنهج على نصوص كتب مدفوعة أو واجهات منافس. المصدر الأول هو أمثلة أصلية ومناظير مختلطة، مواقف من مباريات المستخدم بإذنه، بيانات عامة تُراجع رخصتها، وأمثلة مألوفة المدرسة مع شرح أصلي. 
Workflow: brief → author FEN/rationale → legality checker → engine validation (حدان للحساب وتقييم الاستقرار) → second chess reviewer → pedagogy reviewer → translation QA → accessibility QA → versioned publish. 
لكل درس ≥3 أمثلة متنوعة، ≥5 تمارين جديدة، مجموعة انتقال مفصولة عن التدريب، عنوان مبسط، زمن تقديري وتجربة تطبيقية؛ هذا حد إنتاجي مبدئي. المواقف غير المحسومة multiple valid answers أو استبعاد. لا تسجل تمارين عالية الجودة من مجرد عددها. 
مثال معيار صواب سؤال tactic: كل حركة في خط الحل قانونية، الهدف النهائي صحيح وفق محرك/قاعدة اللعبة، التقييم ثابت عبر إعدادين، لا بديل مكافئ مُصنف خطأ؛ إذا تعارض التحكيم الآلي والبشري يُعلّق العنصر. أسئلة الاستراتيجية لا تعتمد على أعلى eval وحده؛ المبررات مدعومة بنمط الوضع وربط المعنى بالحركة.

## 14. Performance Budget & QA
أهداف قبل القياس وليست نتائج:
| القياس | شرط قبول أولي في reference matrix |
|---|---|
| Rendering | 60fps مستهدف على حاسوب متوسط و30fps على هاتف منخفض، p95 frame ≤16.7ms/33.3ms أثناء حركة الرقعة؛ no freeze |
| Input | p95 click/touch-to-visible feedback ≤100ms، commit locally ≤150ms تحت العبء |
| Launch | أول رقعة قابلة للنقر ≤2.5s warm/cached، ≤5s cold تحت ملف شبكة مختبر محدد |
| Engine | Pv preview في background، لا انتظار إجباري >5s للتمرين؛ وضع تحليل أعمق مع progress وcancel |
| Resume | استعادة 100% من آخر نقلات committed وزمنها حسب سياسة mode |
| Correctness | صفر illegal committed في corpus + property tests؛ جميع perft known positions مطابقة |
| Accessibility | keyboard completion onboarding/move/promotion/review، contrast AA للمكونات الرئيسية، no clipping RTL |
| Reliability | 100% حجـم corpus import/export tests valid، invalid rejected with error; migration/no duplicates |

اختبار reference matrix: desktop 1366×768 و1920×1080، tablet 768×1024، phone 360×800 و390×844، هاتف Android منخفض 3 GB RAM (اختيار جهاز فعلي قبل القياس)، Windows Chromium/Firefox + Android Chrome + Safari iOS عند توفر الجهاز. افصل cold/warm, online/offline؛ سجل engine version، device/browser، build hash، seeds، p50/p95/p99، sample size، battery/thermal عند الحاجة. لا تعتبر محاكاة desktop إثباتاً لأداء هاتف.
- Rules acceptance: initial position perft d1=20 d2=400 d3=8902 d4=197281 (reference); اختبارات Kiwipete وperft مرجعية مستقلة قبل merge، خاصية make/unmake، SAN roundtrip، promotion، mate, draw/repetition, clock edge, stale events.
- Strategy correctness: FEN/PV replay validator؛ اختبارات perspective sign flips وmate scores، لا illegal arrows؛ 100 عينة مدرب قبل release؛ sample ≥95% شرح مفيد وصحيح هدف قبول أولي، أي خطأ قانوني/تضليل حاسم P0.
- Opponent: 1000 مباراة seeded على مستويات مختلفة؛ لا illegal, crash, turn drift. human-likeness pilot منفصل؛ شهادة «calibrated» فقط إذا اجتاز معيار مسجل مسبقاً. 
- UI visual regression بمقاسات ولغات وثيمات مختلفة، screenshot board orientation وletterbox، focus/promotion overlay. كل زر رئيسي، loading, error, empty, offline, reconnect.
- Security: threat model API, replay/duplicate, CSRF/XSS, authz object ownership, rate limits, no engine endpoint live ranked، password/OAuth policy حسب النظام، dependency audit. 
- Release gates: لا P0/P1 مفتوح، manual playthrough (تعلم→مباراة→تحليل→مراجعة)، soaks 60 min، حفظ واستئناف، legal provenance audit، rollback rehearse، privacy checks. 

## 15. قياس «التطور السريع» دون خداع المستخدم
**North Star:** نقاط تحسن في اختبار انتقال ثابت الصعوبة لكل ساعة تدريب فعلي (تقدير جماعي، لا تحويل مباشر إلى Elo). قياسات مكملة: نجاح غير مساعد على وضعيات جديدة، أخطاء قطعة لكل 100 نقلة مناسبة، معدل اكتشاف تهديد لكل فرصة، الاحتفاظ بعد 7/30 يوماً، نسبة نهاية رابحة حُوّلت، نسبة تحليل مكتمل، دقة الشعور بالثقة، وتصنيف Rapid مستقل على نافذة كافية.
- خط أساس قبل التدريب؛ اختبار A/B forms متكافئة لا إعادة الأسئلة نفسها. سجل active time (لا background tabs)، self-selection، مستوى، التزام، ونوع الوقت. لا تعرض رسم صعود مبني على ثلاثة أسئلة.
- تجربة تجريبية: assign عشوائياً balanced بحسب المستوى إلى (أ) لعب + تحليل أساسي و(ب) نفس الوقت + منهج adaptive مع تحليل. حدد مسبقاً primary endpoint ومعيار الاستبعاد، واجمع نتائج follow-up 4 و8 و12 أسبوعاً. اختَر الحجم بعد power analysis من pilot؛ لا تضع عينة اعتباطية كإثبات. أعط الجميع تعلم نافعاً، opt-out، privacy. تقرير mean effects وCI، dropout، intention-to-treat. 
- تجارب scheduler: تدريب مخلوط مقابل blocked بعد أول درس، تغيير فترات المراجعة؛ لا زيادة retention على حساب learning/time. 
- مراقبة سلبيات: إحباط، التلميحات المفرطة، زمن التحميل، الوصول، شكاوى أخطاء الشرح. 
- جلسات usability task-based: onboarding، إجراء promotion، إكمال درس، العودة للتحليل، إلغاء job، العثور على review due. هدف أولي ≥90% إكمال المهام دون مساعدة في pilot؛ توثيق المشاركين والمدد لا تعميم. اللاعبين الضعاف وذوي الإتاحة، mobile وRTL في العينة.

## 16. مراحل التنفيذ — لا تقفز إلى 3D/Online قبل العمود الفقري
التقديرات التالية نطاقات تخطيط لفرقة 4–7 أدوار متداخلة، ليست التزاماً زمنياً. التبعيات تمنع جمع أسابيع ببساطة؛ تقدير فعلي بعد vertical slice.

| المرحلة | مخرج غير قابل للتفاوض | نطاق تقريبي |
|---|---|---|
| P00 Research & Foundation | user flows، rules spec، legal register، test harness، design tokens | 1–2 أسابيع |
| P01 Rules & Board Vertical Slice | مباراة محلية كاملة صحيحة (2D، clock، save/load، PGN)، perft gate | 3–5 |
| P02 Match Simulator | UCI worker، policy منافسين، profiles، calibration baseline، cancel/reset | 3–5 |
| P03 Learning Core | skill graph، onboarding، scheduler، lessons، attempt log، review queue | 4–6 |
| P04 Review Studio | self-review، MultiPV، verified explanations، error cards، transfer tests | 4–6 |
| P05 Art & UX | كل الشاشات الأساسية polished responsive، قطع أصلية، accessibility، audio، RTL | 4–8 بالتوازي |
| P06 Endgame/Opening/Scenario | حزم محتوى معتمدة، branches، لعب من FEN، robust alternatives | 3–5 |
| P07 Progress & Evidence | analytics، pilot وexperimental evaluation، calibration | 3–6 + follow-up |
| P08 Sync & Reliability | local-first، recovery، auth/sync/export/deletion | 3–5 |
| P09 Online Competitive (اختياري) | authoritative server، matchmaking، moderation، fairness، reconnect، load test | 6–10 |
| P10 3D Premium (اختياري) | أصل فني متسق، حماية readability والأداء، 2D fallback | 4–8 |
| P11 Release Readiness | bug triage، legal privacy، operational monitoring، docs، store/web acceptance | 2–4 |

**Alpha:** P00–P04 مع محتوى صغير صالح، ليس رسومات نهائية.  
**Beta:** P05–P08 + تجربة مع لاعبين، لا إعلان علمي للسرعة قبل نتائج الدراسة.  
**1.0:** جودة 2D وتعلم وتحليل أولاً؛ Online و3D لا يعلنان كمنتهيين قبل gates خاصة.
**تقدير واقعي:** لفريق صغير عدة أشهر للإصدار المحلي القوي، وأكثر للـOnline والتجربة البحثية والفن ثلاثي الأبعاد. مطور منفرد يحتاج scope أصغر وتقدير جديد، لا يعد AAA كاملاً في أسابيع.

### Workforce
Product/Game director (vision/priority), chess coach/content lead (اعتماد تربوي), gameplay engineer (rules/clock), ML/AI engineer (opponent/review), frontend/UX engineer (UI accessibility), artist/audio (original assets), QA/security (independent gates). الأدوار قد يجمعها فرد ولكن sign-off مستقل للمحتوى والقواعد مهم. 
Definition of Ready: brief, expected data, flows, accessibility, acceptance, dependency, license. Definition of Done: implementation + automated tests + reviewed content + real-device evidence + versioned assets + no blockers + documentation + rollback. 

## 17. المخاطر والقرارات
| خطر | شدة | الاستجابة |
|---|---|---|
| تعليم خاطئ لأن المحرك شرح غير منطقي | عالية | evidence schema، validator، fallback، مراجعة بشرية |
| خصم يبدو آلياً رغم قوة مناسبة | عالية | human-likeness corpus/calibration، style metrics |
| «Elo» يوهم المستخدم | عالية | فصل التصنيفات؛ نطاق وثقة؛ لا تحويل FIDE |
| الواجهة الرسومية تعطل رؤية الرقعة | عالية | board-first، 2D default، test silhouette، motion reduce |
| حفظ PGN مع تاريخ ناقص أو clock bug | عالية | event sourcing، property tests، crash/reconnect |
| تضخم المحتوى أو الافتتاحيات | عالية | DAG وحدات صغيرة، production gates، transfer test |
| حقوق قطع/صور/محرك/بيانات | عالية | asset registry، GPLv3 fulfillment، dataset provenance، legal review |
| تداخل التحليل مع اللعب المصنف | عالية | server entitlement، حذف endpoint live، مراقبة abuse |
| استهلاك بطارية | متوسطة | worker budgets، profiling، cancel/background pause |
| نموذج تكيف يحبس الطالب في نفس المهارة | متوسطة | عشر فرص جديدة، variety quota، manual override وpilot |
| استخدام بيانات مباريات خاصة | عالية | opt-in remote processing؛ local alternative؛ export/delete |

قرارات تحتاج موافقة قبل الإنتاج: الاسم والهوية النهائية، المنصات، stack بعد spike، هل PVP/3D من 1.0 أم لاحقاً، حجم الفريق، الميزانية والمحتوى المرخص، مدى المعالجة السحابية. الوثيقة اختارت web-first و2D-first كاقتراح لتسريع التحقق، لا كقيد نهائي.

## 18. حزمة التسليم والمعايير
- 01: Master Blueprint AR.
- 02: Skill Graph & curriculum seed JSON قابل للقراءة والتوسيع. ليس بنك أسئلة كامل.
- 03: Art/UX Screen Production Specification بمتطلبات كل شاشة وحزمة الفن.
- 04: QA Acceptance Matrix CSV مع معرفات phases وطرق التحقق.
- 05: Master Implementation Prompt AR لتسليم العمل (خطة، ليست تصريحاً لوكيل لإطلاق نشر أو اتصال).
- 06: Clickable UI concept (HTML offline): نموذج بصري أصلي محدود يبرهن تنظيم الشاشات، لا محرك شطرنج منفذ ولا اختبار أداء إنتاج.
- README: كيف تبدأ، وإجراءات التحقق.

## 19. المراجع
[S1] Southwick, D. A. et al. (2026). Not All Practice Is Created Equal: Longitudinal Evidence From Over 40,000 Chess Players. Psychological Science, 37(7). DOI: 10.1177/09567976261452568. https://www.psychologicalscience.org/journals/psychological-science/09567976261452568/ — الدليل الرصدي.
[S2] Charness, N. et al. (2005). The role of deliberate practice in chess expertise. Applied Cognitive Psychology 19, 151–165. https://doi.org/10.1002/acp.1106
[S3] Gobet, F., & Campitelli, G. (2007). The role of domain-specific practice, handedness, and starting age in chess. Developmental Psychology 43, 159–172. https://pubmed.ncbi.nlm.nih.gov/17201516/
[S4] Dunlosky, J. et al. (2013). Improving Students' Learning With Effective Learning Techniques. Psychological Science in the Public Interest, 14(1), 4–58. https://doi.org/10.1177/1529100612453266
[S5] McIlroy-Young, R., Sen, S., Kleinberg, J., & Anderson, A. (2020). Aligning Superhuman AI with Human Behavior: Chess as a Model System. https://arxiv.org/abs/2006.01855
[S6] FIDE Handbook. Laws of Chess effective 1 January 2023. https://handbook.fide.com/chapter/e012023 — تحقق من الإصدار النافذ عند release.
[S7] Stockfish official repository and GPLv3 terms. https://github.com/official-stockfish/Stockfish — تضمين الترخيص والمصدر المطابق للنسخة الموزعة أو رابط مصدر يفي بالمتطلبات؛ مراجعة قانونية بحسب طريقة التوزيع، بما فيها WebAssembly. لا تفترض أن تواصل UCI يحسم كل مسائل الترخيص.
