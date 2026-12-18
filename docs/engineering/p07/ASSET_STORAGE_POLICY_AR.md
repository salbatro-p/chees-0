# CHECKMATE ATELIER — سياسة تخزين الأصول والبيانات
**القرار:** Git الحالي مناسب للأصول الصغيرة وقابل لإعادة البناء؛ لا يُعتبر وحده نظام إدارة أصول AAA لكميات 4K أو 3D أو الصوت السينمائي. هذه سياسة تدريجية؛ لا ندّعي تنفيذ LFS أو CDN أو مزامنة سحابية في P07.

| الطبقة | المسار الحالي / المقترح | القاعدة |
|---|---|---|
| Code / content | packages/، apps/web/src/، scripts/، docs/ | Git، تغييرات قابلة للتدقيق واختبارات ومراجعات |
| Source art | art/source/ | الأصل القابل للتحرير + سجل الترخيص ومصدر الأصل ومعرف ثابت؛ JSON/SVG الصغير في Git؛ المستقبلي PSD/BLEND/EXR/WAV master في LFS أو DAM خاص |
| Runtime art | apps/web/public/art/pieces/، sound/، fonts/ | نسخ تشغيل صغيرة، توليد من المصدر حيث يمكن، تحسين وضغط، لا خامات العمل أو صور QA في حزمة التطبيق |
| Build | dist-web/، dist/ | مولّد ومهمل من Git؛ CI يبني من commit معروف؛ إصدارات مستقبلية في مخزن release خاص |
| Engine | apps/web/public/engine/ | محلي خارج Git؛ نسخة pinned، تحقق بصمة، ترخيص قبل أي إعادة توزيع |
| QA | evidence/pNN/ | نتائج نصية، screenshots مختارة؛ فيديوهات وملفات كبيرة في مخزن artifact بإصدارات وSHA-256 ورابط وصول خاص |
| Local player | قواعد IndexedDB الحالية، ومنها checkmate-atelier-p07 | بيانات لا تُرفع إلى Git. معاملات، مراجعة الإصدار، replay وتصدير وحذف حيث نُفذ |
| Research | pilot-private/ خارج Git (يفضل خارج checkout) | وصول محدود، تشفير، موافقة، سياسة احتفاظ وحذف؛ لا بيانات مشاركين حقيقيين في المستودع |
| Online profile (future P08+) | API وحسابات وقاعدة خادمية خاصة | احفظ أحداثاً ذات idempotency key، optimistic concurrency، ترحيل schema، backup واختبار restore، سياسة تضارب، حذف وتصدير، access controls |

## عندما تتوسع الأصول
- كل asset له stable ID، فئة، نسخة، source/runtime path، حقوق الاستخدام، author/provenance، SHA-256، أبعاد وصيغة، budget، dependencies، and review status. أصل واحد مرجعي، لا نسخ عشوائية.
- عتبة مقترحة للمراجعة: ملف ثنائي source فوق 5 MiB أو مجموعة تزيد 50 MiB؛ قرر LFS أو DAM/content-addressed object storage خاص مع قفل تحرير appropriate للملفات غير القابلة للدمج. تجنب history bloat والأصول المكررة. قبل تفعيل LFS راجع حصة التخزين والباندويث والنسخ الاحتياطي؛ لا ترحيل تاريخ Git دون خطة.
- إصدارات تشغيل مستقبلية: textures compressed and resolution variants حسب منصة العرض، 3D GLB مع LOD إذا صار العرض ثلاثي الأبعاد جزءاً من التصميم، صوت مضغوط، content-addressed hashed assets، loading عند الحاجة، نسخة offline واضحة؛ CDN فقط للأصول المصرح بها بعد قرار الإطلاق. لا حاجة إلى 4K لكل قطعة أو تحويل واجهة شطرنج إلى تجربة ثقيلة بصرياً.
- CI: تحقق سجل الأصول، البصمات، missing references، أحجام حزمة التشغيل وحقوق الاستخدام، screenshots للمقاسات، no private data. ضع حد الانحدار للأحجام بناء على قياسات فعلية قبل المرحلة الفنية التالية؛ لا ادعاء بتفعيل DAM أو CDN الآن.
- دورياً: inventory، dedup، اختبار قابلية إعادة إنتاج المصدر → runtime، ونسخ احتياطية مستقلة للأصول غير القابلة لإعادة البناء. حذف الملفات الثقيلة من أحدث commit لا يزيلها من تاريخ Git، لذلك القرار قبل استيرادها.
