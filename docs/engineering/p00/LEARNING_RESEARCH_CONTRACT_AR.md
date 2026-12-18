# Learning Research Contract — evidence before speed claims
هذه وثيقة بحث وتنفيذ تربوي لـP03/P04/P07، لا بنك تمارين ولا نتائج تجربة. تأتي من Blueprint v1.0 واستشهاداته؛ لا تغيّر graph المهارات الأصلي.

## الفرضيات ومقاييسها
- H1: مع نفس وقت التدريب الكلي، المتعلم الذي يستخدم دروساً ومحاولات مستقلة وتحليل أخطاء موجهاً يحقق نتيجة أفضل في وضعيات جديدة مماثلة في الصعوبة مقارنة بالتدريب العام؛ لا نضمنها.
- H2: مراجعة الأخطاء بعد فاصل زمني مع اختبار جديد تحقق احتفاظاً أعلى من إعادة رؤية الحل فقط.
- H3: خصم بشري المحاكاة قد يجعل التطبيق أكثر تمثيلاً للمباراة البشرية من خصم محدود القوة؛ يحتاج معايرة منفصلة قبل ربطه بالتعلم.
- primary outcome: تغيير نتيجة اختبار انتقال pre/post على نماذج متكافئة لكل ساعة active training في cohort؛ لا تحويل مباشر إلى Elo.
- secondary outcomes: فرص تطبيق المهارة في مباريات غير مساعدة، success/opportunity، blunders per comparable opportunity، retention at 7/30 days، وقت الدراسة الفعلي، dropout، usability، رضا اللاعب. Elo داخل المنصة مؤشر ثانوي في عينة كافية، وليس FIDE.

## Scientific guardrails
Southwick et al. (2026، DOI 10.1177/09567976261452568) دليل ارتباطي، لا يثبت أثر تطبيقنا. Charness et al. (2005، DOI 10.1002/acp.1106) يشير إلى أهمية الدراسة الجادة؛ Gobet & Campitelli (2007، DOI 10.1037/0012-1649.43.1.159) يبين تفاوت الأفراد. Dunlosky et al. (2013، DOI 10.1177/1529100612453266) يراجع الاستدعاء والمراجعة المتباعدة في التعلم العام، لا يحدد فترات مثلى للشطرنج. Maia paper (https://arxiv.org/abs/2006.01855) يقيس توقع قرارات بشرية، لا تحسن الطالب. عتبات graph والجدول الزمني فرضيات تشغيلية تعدّل بالـpilot.

## Pipeline content QA
1. كل Skill ID في JSON الأصلي يملك objective observable وprerequisites؛ ID stable.
2. لكل درس: FEN حقيقي وقانوني، primary skill، source/provenance، objective، answer set + alternative rationale، independent transfer family، language review.
3. المحتوى التجريبي لا يصل إلى user-facing curriculum بلا engine legal replay وتقييم استقرار ومراجعة مدرب مستقل. لا تخمين حل من LLM.
4. مجموعة train/transfer منفصلة بحسب family/game؛ منع near-duplicates (mirror/transpositions when equivalent). إعادة حل الموقف المعروف ليست انتقالاً.
5. الأولوية التعليمية الأولى: حركة القطع، التهديد، check، castling، promotion/en passant، mate/stalemate. ثم نمط تكتيكي وتطبيق، نهاية أساسية، مبادئ افتتاح. لا فتح 63 مهارة كلها بلا اعتماد مرحلي.
6. evidence event مستقل: item_version+family_id، attempts/hint level/activeMs، legal response، outcome، mastery eligibility، opportunity label. الحل بعد تلميح سجّل مساعدة ولا يرفع اختبار الاستقلال.

## Pilot procedure (P07)
قبل التجربة: سجل protocol، endpoint، power analysis وفق pilot variance، تعداد العينة/stratification ومستوى البداية، عشوائية وتكافؤ ميزانية الوقت، inclusion/exclusion وanalysis plan.
عنصر المقارنة مفيد أيضاً: standard games + common review vs adaptive schedule + same total active minutes. يتلقى الجميع تدريباً نافعاً، مشارك راغب وopt-out؛ use local or consented research telemetry.
قيّم نماذج A/B مستقلة ومراجعة مدرب؛ قياس 4/8/12 أسابيع مع متابعة retention، effect sizes + uncertainty، missingness وdropout. احتفظ privacy ونتائج سلبية. لا تُعرض «تطور أسرع بنسبة كذا» قبل evidence.
P00 لا يجند مشاركين، ولا يوفّر corpus جاهزاً، ولا يجمع البيانات.
