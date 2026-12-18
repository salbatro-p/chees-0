# استراتيجية منصة متعددة — جودة الإطلاق لا مجرد التغليف

هدف المنتج: CHECKMATE ATELIER تجربة شطرنج تعليمية أصلية سريعة وواضحة ومميزة على هاتف وحاسوب. هذه خطة gates، وليست ادعاء إصدار مقبول بالمتاجر أو جودة AAA نهائية. لا نختار إطار تغليف Native أو نفتح حساب نشر قبل تدقيق المنصة ومتطلبات المالك.

| المنصة | ما أصبح موجوداً | الاختبار/العمل المطلوب قبل الإصدار |
|---|---|---|
| Web/PWA | shell versioned، manifest، master icon، 192/512، local-first، optional sync reference | Host HTTPS، تثبيت وانطلاق على متصفحات وأجهزة فعلية، upgrade/recovery، offline cache، تحديثات |
| Android / Play Store | منطق وواجهة touch-responsive وأصول قابلة لإعادة الاستخدام | اختيار wrapper/native host مع origin آمن وثابت، AAB موقع، Android lifecycle/back/resume، offline startup، اختبار الأجهزة والذاكرة والحرارة، امتثال البيانات والتصاريح والمكتبات |
| Windows/Linux / Steam | نفس قواعد اللعبة وواجهة desktop وkeyboard | desktop executable + الأصول اللازمة داخل depot، launch offline، اختبار شاشة كاملة/دقة/تحكم، save location ثابت وupgrade، Steamworks submission، حقوق المحرك، مراجعة المتجر |
| iOS / متاجر إضافية | محتوى وقواعد مشتركة وليس build معتمداً | lifecycle، input، سياسة المتجر والأذونات والحقوق، توقيع واختبارات حقيقية، إعداد خاص بكل منصة |

Google Play ينشر التطبيقات الجديدة بصيغة Android App Bundle؛ Steam يتطلب إعداد build/default branch/depot ومراجعة إطلاق. راجع [Android Developers](https://developer.android.com/guide/app-bundle) و[Steamworks review process](https://partner.steamgames.com/doc/store/review_process) وقت التجهيز الفعلي. لا تُحمّل ملفات محرك لازمة فقط بعد الإطلاق على Steam؛ حزمة إصدار اللعبة يجب أن تكون كاملة ومرخصة ومجربة.

## Gates قبل وصف التجربة بأنها AAA
1. **Correctness & reliability:** لا تلف أو فقد صامت للمباريات/التقدم؛ clock/promotion/review and sync tests؛ restore بعد موت العملية؛ offline وتصاريح واضحة. P08 مرشح مرجعي، يحتاج audit واقعي وHTTPS وتشغيل.
2. **Performance:** لا نضخم الحزمة من خلال رسوم غير مستخدمة. ميزانية shell 3 MiB غير مضغوطة دون المحرك، والقياسات الواقعية يجب أن تشمل cold/warm startup، input-to-display p95/p99، memory/thermal/battery، frame consistency ووقت التحليل على أجهزة ضعيفة ومتوسطة وقوية. لا نسب نجاح أو FPS مصطنعة.
3. **Art direction:** قطع وboards أصلية + مواد/إضاءة 3D عند P10، قراءة واضحة للصورة silhouette، الإتاحة، reduced motion، audio/haptics اختيارية، 2D low-end fallback بنفس منطق اللعبة؛ مراجعة فنية بجلسات لعب فعلية. الأيقونة الحالية أساس هوية وليست capsule art نهائي.
4. **Platform UX:** أحجام لمس مناسبة، responsive density، لوحة مفاتيح/قارئ الشاشة، localization، تمرير واضح، إيقاف واستئناف، حماية progress عند تحديث البرنامج.
5. **Education & multiplayer:** اعتماد مستقل للمناهج وتجربة P07 البشرية؛ P09 اللعب المتصل المصنف وسلطة خادم وتحويلات صحيحة، عدم المساعدة أثناء ranked. لا كشف نتائج مصطنعة.
6. **Release operations:** SBOM/حقوق الأصول والمحرك، builds قابلة للتتبع، QA physical matrix، إصلاح الأخطاء الحرجة، crash reports opt-in، privacy & deletion، signing وrelease channels، أيقونات وscreenshots حقيقية وstore metadata مخصصة.

لا نشر ولا إنشاء حسابات متجر ولا تكاليف أو شراء خدمات دون موافقة المالك. P08 لا يزعم أن برنامج Android أو Steam تم بناؤه أو قبوله.
