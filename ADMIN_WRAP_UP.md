# Admin MVP integration status

## قبول App Router وLAP-109 بعد النشر — 2026-12-29

| ما تم التحقق منه | دليل الإنتاج |
| --- | --- |
| Admin | طابق `main` محلياً وعلى GitHub الـ commit الكامل `64ca3facc7b2cd382f10eaa892dd6091e8bfb31e`. نجح فحص Vercel له عند 13:41:41 UTC وأشار إلى النشر `AkBkfP4j5x6Ct3R4d7vLP3dseVXZ`. قدّم `admin.pixelstoreonline.com` بناء Next ‏`QDIoOtnFgAZlkhPm7WJfA`؛ حزمة `24ijgrkkw6yuq.js` من نفس النطاق تحتوي `data-deployment-id` بالقيمة `dpl_AkBkfP4j5x6Ct3R4d7vLP3dseVXZ`. [حالة الـ commit](https://api.github.com/repos/pixelstoresy2002-netizen/pixel-store-admin/commits/64ca3facc7b2cd382f10eaa892dd6091e8bfb31e/status) · [نشر Vercel](https://vercel.com/pixelstoresy2002-5692/pixel-store-admin/AkBkfP4j5x6Ct3R4d7vLP3dseVXZ) · [حزمة النطاق الفعلي](https://admin.pixelstoreonline.com/_next/static/immutable/chunks/24ijgrkkw6yuq.js) |
| Backend والتوجيه | أعاد `GET /api/version` على نطاق API كود 200 و`9fd944caf246eb821b17c4eaea9adc3ad96c18fa` من `VERCEL_GIT_COMMIT_SHA`. وجدنا عنوان Backend المباشر وSHA المراجع في حزم الإنتاج. أعادت مسارات `/api/auth/get-session` و`/api/admin/analytics` و`/api/version` كود 404 على **نطاق Admin**. أعاد analytics على **نطاق API** دون جلسة `401 ADMIN_AUTH_REQUIRED` مع السماح بـ Origin الإنتاج وcredentials. عرضت اللوحة في المتصفح المعزول 27 منتجاً، منها 27 فعّالاً، بجلسة مصادق عليها. [إصدار Backend](https://api.pixelstoreonline.com/api/version) |
| المسارات | استخرجنا الـ30 مساراً من commit النشر وفحصناها عبر GET على نطاق الإنتاج. رجعت كلها 200 مع تطابق `x-matched-path`؛ للمسارات الديناميكية استُخدم UUID لفحص مطابقة القالب. أعادت `/taxonomy` صفحة Next تحمل `NEXT_REDIRECT` ثم انتقل المتصفح إلى `/taxonomy/categories`. مسار اختباري غير موجود رجع 404. التحقق من وجود مسار مستقل عن وجود سجل تجاري بذلك المعرّف. |
| التنقّل والنماذج | فُتح محرر خدمة حقيقية وأعيد تحميله. أعاد Back قائمة الخدمات دون نموذج وأعاد Forward نموذجاً واحداً مع تمييز الخدمات في القائمة الجانبية. فُتح محرر Family A مباشرة. أعادت قائمة البانرات صفر نماذج، وفتح رابط الإضافة نموذجاً واحداً في `/banners/new`. |
| سياق القائمة واللغة | بعد فتح محرر سجل ثم الرجوع منه دون حفظ، عاد الرابط بدقة إلى `/products?sort=sku&page=2`. وبحث مستقل أعاد `PXL-PRELAUNCH-DEMO-A` ونفس رابط التصفية بعد الرجوع. بقيت الإنجليزية وLTR عبر التنقّل وإعادة التحميل، وطُوبقت معاينات الخدمات أولاً بالعربية ثم بالإنجليزية. |
| معاينات الصور | عُرضت الصور الخمس عشرة في قائمة الخدمات، كلّها مكتملة التحميل وبعرض فعلي موجب، بنفس الترتيب في اللغتين. أعادت تفاصيل `cooling-solutions` و`hardware-maintenance` و`security-cameras` خمسة روابط فريدة لكل خدمة، مرتبة 0–4 مع نص بديل في اللغتين، وكل روابط التسليم رجعت `200 image/png`. فُحصت أيضاً معاينات محرر خدمة التبريد الخمس (1280×840)، وبانرات الإدارة الخمسة (1672×941)، وصورتا معرض Family A بعد إظهارهما في المحرر (1254×1254). |
| الموارد | أعادت ملفات JavaScript الفريدة الـ23 المشار إليها في صفحات المسارات كود 200، وكذلك ملف CSS المستخدم في صفحة إنشاء المنتج. |
| الخروج والحماية | بعد تسجيل الخروج من الجلسة المعزولة عاد التطبيق إلى الدخول. زر Back أعاد رابط دخول مع وجهة المنتج، وبقيت لوحة الإدارة مخفية. فتح `/services` مباشرة أعاد `/login?next=%2Fservices`. |

**اختبارات الكتابة.** نجحت الاختبارات المعزولة المستهدفة 9/9 على commit النشر. غطّت مطابقة SHA ومصدره، منع الكتابة قبل إرسالها عند إصدار غير معتمد، HTTP 409 للأرشفة والمراجع والتزامن، واحتفاظ محررات المنتجات والتصنيف والإعدادات بالمسودات. اقتصر التفاعل الحي على المصادقة والقراءة والتنقّل. لم تُرسل كتابات أعمال أو عمليات حذف أو رفع.

**الدخول الجديد والقراءة المباشرة.** سجّل المالك الدخول في تبويب الإنتاج المعزول بعد الخروج. عاد النموذج تلقائياً إلى `/services`، وبقيت الجلسة واللغة بعد إعادة التحميل. عرضت النظرة العامة الأرقام نفسها، وأعادت قراءة `https://api.pixelstoreonline.com/api/admin/analytics` من المتصفح المصرّح له غلاف بيانات يضم `products` و`customerRequests` و`offers` و`services` و`asOf`. لم يُرصد كود HTTP لقراءة المتصفح المحمية أو لإرسال نموذج الدخول. أُعيدت الواجهة للعربية وأُغلقت الجلسة؛ زر Back أعاد صفحة الدخول دون قائمة الإدارة. لم يسجّل المتصفح تحذيرات أو أخطاء أو رسائل hydration خلال العينة المفحوصة.

**ملاحظة انتقال بين الإصدارين.** مرة واحدة، عند الرجوع من مستند JSON على نطاق Backend إلى `/`، عرض المتصفح واجهة الجذر القديمة بأزرار الأقسام والحزمة `1hc2yif2bel2p.js`. أعادت إعادة تحميل الصفحة فوراً التخطيط الجديد والإنجليزية المحفوظة. تكرار نفس الرجوع عبر النطاقين بعد التحديث أعاد التخطيط الجديد أيضاً. وأكّدت قراءة مستقلة للجذر كود 200 والبناء `QDIoOtnFgAZlkhPm7WJfA` وحزمة النشر الجديد مع `Cache-Control: public, must-revalidate, max-age=0`. لم يُحسم أي مستوى من التخزين أعاد المستند القديم. نجح الرجوع والتقدّم داخل مسارات التطبيق، ونجح حجب المحتوى بعد الخروج.

**الحكم.** مقبول على الإنتاج لتوافق LAP-109 ومسارات App Router مع ملاحظة الاستعادة العابرة أعلاه. LAP-109 مؤهلة للنقل إلى Done لهذا الإصدار. لم تُعدّل حالة Linear. يتطلب إصدار Backend بعقد مختلف مراجعة جديدة. اقتصر تعديل المستودع في هذا القبول على هذا السجل.

<a id="lap-109"></a>

## LAP-109 — توافق إصدار Backend، 2026-12-29

**قرار التوافق.** اعتمدت نسخة Admin المحلية على `main` إصدار Backend الكامل `9fd944caf246eb821b17c4eaea9adc3ad96c18fa` للعمليات القائمة. يحلّ هذا التحقق محل ملاحظة حجب الإصدار في سجل ترحيل App Router أدناه. وقت الفحص، أعاد نطاق Admin العام HTTP 200 لصفحة الدخول وبقي يقدّم البناء `bzqWyCc1YyCAsXGPvl-CO` الذي طابقه المالك سابقاً مع `2a1165b`. لم تُنشر التعديلات المحلية.

**أدلة المراجعة.**

- أبلغت قراءة حديثة من نطاق API عن SHA الكامل أعلاه بمصدر `VERCEL_GIT_COMMIT_SHA`. أعادت Swagger وOpenAPI وPostman استجابات 200. يستخدم Swagger الملف المنشور نفسه مع تعطيل إرسال الطلبات من واجهة التوثيق. [Version](https://api.pixelstoreonline.com/api/version) · [Swagger](https://api.pixelstoreonline.com/docs)
- الإصدار يتقدم على `f42833ec64588a6a5d147d881fd910feaaf71123` بثلاثة commits تخص ترحيل صور الخدمات والتحقق من تسليمها وتوثيق النتيجة. تطابق Git tree لـ `src` (`df21823182a7e7f0ed8f6df05934d97e52d6db9e`) ولـ `prisma` (`72a6b98ad7dfd4129e64096f146c49848d13d860`)، وكذلك ملف قفل الحزم. يشمل التطابق مسارات API ومنطق التفويض والتحقق وعمليات قاعدة البيانات. [مقارنة الإصدارين](https://github.com/pixelstoresy2002-netizen/pixel-store-api/compare/f42833ec64588a6a5d147d881fd910feaaf71123...9fd944caf246eb821b17c4eaea9adc3ad96c18fa)
- ولّدنا وثيقتَي الإصدار المقبول من مصدره المثبّت وقارنّاهما بنسختين حديثتين من الإنتاج عبر مساواة JSON كاملة. تطابقت OpenAPI 3.1.0، إصدار API ‏1.0.0، بكل مخططاتها الـ57، وتطابقت مجموعة Postman بما فيها الأمثلة. بذلك لم يتغيّر أي method أو DTO أو حقل مطلوب أو غلاف استجابة في العقد المنشور. [OpenAPI](https://api.pixelstoreonline.com/openapi.json) · [Postman](https://api.pixelstoreonline.com/postman-collection.json)
- راجعنا تسليم Backend المثبّت بنفس SHA. تستمر مصادقة Better Auth واشتراط صلاحية Admin، والتحقق من Origin الفعلي عند الكتابة. تستخدم تعديلات PATCH معرّف السجل وقيمة `expectedUpdatedAt` الصادرة عن الخادم. يستمر فصل 401 للجلسة عن 403 للصلاحية أو المصدر، وتُعاد تعارضات 409 بكود العملية و`requestId`. [تسليم الواجهة](https://github.com/pixelstoresy2002-netizen/pixel-store-api/blob/9fd944caf246eb821b17c4eaea9adc3ad96c18fa/docs/FRONTEND_API_HANDOFF.md) · [تسليم Admin](https://github.com/pixelstoresy2002-netizen/pixel-store-api/blob/9fd944caf246eb821b17c4eaea9adc3ad96c18fa/docs/HANDOFF_ADMIN_MVP.md)

| المسار تحت `/api/admin` | الطرق المنشورة | عقد دورة الحياة |
| --- | --- | --- |
| `/products` | GET, POST, PATCH | الإخفاء عبر `isActive: false`. يبقى إنشاء عائلة المتغيرات المخفية ذرياً. إرسال إعدادات السمات أو المعرض يستبدل العلاقات، وحذف الحقل من PATCH يبقيها. |
| `/taxonomy/{kind}` | GET, POST, PATCH | للفئات والعلامات التجارية ووسوم الاستخدام. الأرشفة عبر `isActive: false`؛ المراجع القائمة قد ترفضها بـ `409 TAXONOMY_REFERENCED`. التزامن أو تضارب المعرّفات يرجع `TAXONOMY_CONFLICT`. تبقى قيود التسلسل الأبوي. |
| `/offers` | GET, POST, PATCH | التعطيل عبر `isEnabled: false`. يبقى المنتج المرتبط ثابتاً، ويحسب الخادم الحالة حسب النافذة الزمنية. |
| `/banners` | GET, POST, PATCH | الأرشفة عبر `isActive: false`. تستمر السجلات المؤرشفة ضمن حد خمسة HERO واثنين PROMO، وتبقى الصورة. |
| `/services` | GET, POST, PATCH | الأرشفة عبر `isActive: false`. المعرض يرتّب حتى خمس صور؛ `items: []` يفك الارتباط ويبقي الوسائط. |
| `/media` | GET, POST | الرفع بصيغة multipart، بحد 3 MiB. الرفع الجديد 201 وإعادة الملف بنفس مفتاح idempotency تعيد 200. اختيار الصور متاح لحالة READY فقط. |
| `/settings`، `/customer-requests` | GET, PATCH | تعديل سجل الإعدادات المفرد الموجود، أو حالة الطلب وملاحظاته. تبقى لقطات الاستفسار التاريخية محفوظة. |
| `/attributes`، `/analytics` | GET | مراجع السمات والإحصاءات للقراءة. كتابة ارتباطات السمات تتم ضمن PATCH المنتج. |

**الحذف والتكامل المتبقي.** لم يظهر DELETE في أي مسار ضمن OpenAPI أو Postman. العمليات المنشورة العشر للقراءة والست للإنشاء/الرفع والسبع للتعديل تغطي التكامل الحالي. أي واجهة حذف دائم تتطلب إصدار Backend يحدّد المورد والمعرّف، وقيود المراجع والأثر على السجلات أو أصول الصور، وشرط التزامن والاستجابة والأخطاء. تبقى مراجعة ذلك الإصدار مهمة مستقلة. [LAP-109](https://linear.app/lap-store/issue/LAP-109)

**تغييرات Admin.** أُضيف SHA المراجع إلى الحارس في `src/lib/backend-version.ts` مع إبقاء الإصدارين السابقين المعتمدين. يتطلب الحارس استجابة HTTP 200 ومطابقة المصدر وSHA بالكامل في كل محاولة. غطّت `src/lib/backend-version.test.ts` و`src/lib/admin-integrations.test.ts` إعادة التحقق، ومنع الطلب قبل الكتابة عند SHA مختصر أو مشابه، وPATCH الأرشفة مع شرط التزامن، ونقل خطأ المراجع بلا إعادة إرسال. بقيت الصفحات والمحررات وعميل API على حالها. اختبارات عمليات الكتابة والرفع معزولة، واقتصرت الطلبات الحية في هذه المراجعة على القراءات العامة.

**نتائج LAP-109 المحلية.** نجحت الاختبارات الكاملة 169/169 (الـ168 السابقة واختبار الأرشفة عبر تغيّر الإصدار)، والاختبارات المركزة 3/3. نجحت TypeScript وESLint وبناء الإنتاج و`git diff --check`؛ سجّل `npm audit` صفر ثغرات. معرّف البناء المحلي `FurligtYBway2VqcJC9FS`. طابق فحص manifest المسارات الثلاثين بالاسم، وتحقق من خلو جدول rewrites للإنتاج ومن مطابقة `next-env.d.ts` لنسخته قبل البناء. تفعيل التوافق في Admin الإنتاجي ينتظر نشر هذا التعديل والتحقق من نسخة الواجهة المنشورة.

## ترحيل لوحة الإدارة إلى App Router — قبول محلي، 2026-12-29

**نطاق القبول.** التغييرات في شجرة العمل على `main` فوق `2a1165bc98db4e31cc21f7f83bdf21ab8095c017`. آخر واجهة إنتاج مقبولة هي البناء `bzqWyCc1YyCAsXGPvl-CO` الموثّق أدناه. تقييم هذه الفقرة يخص البنية المحلية الجديدة. لم يحدث نشر أو تعديل لبيانات المتجر خلال الفحص.

| المرحلة | النتيجة |
| --- | --- |
| A — الهيكل والجلسة | بقيت `/login` خارج التخطيط المحمي. التخطيط المشترك يحافظ على القائمة واللغة والجلسة أثناء التنقّل ويحدّد القسم من المسار. روابط العودة بعد الدخول محصورة بمسارات التطبيق. |
| B — القوائم | لكل قسم صفحة وتحميل مستقل. البحث والتصفية والترتيب والترقيم المدعومون محفوظون في الرابط. لا تحمل القائمة نموذج إنشاء أو تعديل كامل. |
| C — المحررات | لكل عملية مستقلة صفحة. التعديل المباشر يبحث عن UUID ضمن صفحات المجموعة الموثّقة. تعالج الواجهة غياب السجل ورفض الصلاحية وفشل القراءة. الحفظ الناجح يرجع إلى سياق القائمة ويقرأ البيانات مجدداً. تعارض الحفظ يبقي المسودة في المحرر. |
| D — تنظيم الملفات | فُصلت سجلات ونماذج المنتجات والطلبات والموارد والوسائط عن التخطيط. بقيت أسعار المتغيرات وسماتها ومعارض الصور ضمن عمليات الحفظ الأصلية. تفاصيل المسارات والملفات في [دليل المشروع](README.md#dashboard-routes). |
| E — المتصفح | سجّل المالك الدخول في متصفح معزول على localhost. عاد تلقائياً إلى الخدمات. فتحنا القوائم ومحررات السجلات، وفحصنا إنشاء المنتجات والموارد ورفع الوسائط وتعديل الإعدادات بقراءات محمية. تأكّد الرجوع والتقدّم وإعادة تحميل محرر الخدمة، واستعادة نص بحث المنتج بعد الرجوع من محرره. بعد الخروج، أعاد Back عرض صفحة الدخول واختفت بيانات الطلب. |

**العرض والمسودات.** اختُبر محرر الخدمات بعروض 1440 و768 و390 بكسل. فُحص الاتجاهان RTL وLTR والتبديل بين اللغتين مع مسودة غير محفوظة. لم يظهر تمرير أفقي للصفحة في القياسات. اختبارات الحفظ والتعارض والاستجابة غير المؤكدة وتكرار الإرسال استعملت بيانات محلية معزولة.

**الأمان والعقود.** بقيت قراءات الإدارة في المتصفح وتستخدم `credentials: include` و`cache: no-store`. يفصل العميل بين 401 و403. يخلو جدول rewrites في بناء الإنتاج من أي مسار؛ يبقى بروكسي localhost للتطوير. يوم التحقق أعاد [إصدار Backend](https://api.pixelstoreonline.com/api/version) القيمة `9fd944caf246eb821b17c4eaea9adc3ad96c18fa` من `VERCEL_GIT_COMMIT_SHA`. روجعت [OpenAPI 1.0.0](https://api.pixelstoreonline.com/openapi.json) و[Postman](https://api.pixelstoreonline.com/postman-collection.json). استُخدمت نقاط قراءة المجموعات الحالية للصفحات الجديدة. قائمة الإصدارات المعتمدة في `backend-version.ts` تشمل `f42833e` و`edc2b33`. الكتابات التي تتطلب هذه القائمة تبقى محجوبة على الإصدار المرصود إلى أن تُراجع مطابقة عقوده.

**سجل الملفات.** أضيفت صفحات `src/app/(dashboard)` الواردة كاملة في README، والتخطيط المشترك وحدود التحميل والخطأ و`media/layout.tsx` و`src/app/not-found.tsx`. أضيفت وحدات `src/features` و`src/providers/dashboard.tsx` و`src/hooks/{use-draft-navigation,use-management-route}.ts` و`src/components/{DashboardShell,EditorBack,RecordLoader}.tsx`. تضم `src/lib/admin-routing.ts` قواعد المسارات والبحث المرقّم. أزيلت صفحة الجذر القديمة ونُقلت مسؤوليات `src/components/admin/{AdminDashboardClient,AdminResourceManager,AdminSettingsView,DashboardOverview,MediaManagement,ProductManagement,RequestManagement}.tsx` إلى التخطيط والميزات. شملت التعديلات أيضاً `src/app/login/page.tsx` و`src/lib/{api,product-list}.ts`، وملفات الاختبار `admin-routing.test.ts` و`product-list.test.ts` و`product-management.integration.test.mjs` و`test-support/next-router.mjs`، وسكربت الاختبارات في `package.json` والتوثيق. بقيت تعديلات المستخدم السابقة في `admin-integrations.test.ts` خارج هذا الترحيل. إصدارات الحزم وملف القفل على حالها.

**التحقق الآلي.** نجح `npm test` بعدد 168/168، منها الاختبارات السابقة وعددها 159. نجحت TypeScript وESLint وبناء الإنتاج و`git diff --check`، وأعاد `npm audit` صفر ثغرات. طابقت مقارنة آلية جميع مسارات المستخدم الثلاثين في `.next/app-path-routes-manifest.json`. معرّف البناء المحلي `4e3ibCCmmTnI8KIKBP4os`. طُوبق `next-env.d.ts` مع حالته الأصلية بعد البناء.

| قياس بناء الإنتاج المحلي | قبل الترحيل | بعده |
| --- | ---: | ---: |
| مسارات التطبيق، باستثناء مسارات Next الداخلية | 2 | 30 |
| عدد ملفات JavaScript المشار إليها في HTML صفحة النظرة العامة | 8 | 12 |
| مجموع أحجام هذه الملفات قبل الضغط بالبايت | 765,299 | 638,377 |

انخفض مجموع الملفات الأولية للنظرة العامة بمقدار 126,922 بايت (16.6%). بلغت قائمة المنتجات 670,983 بايت، وإنشاء المنتج 715,791 بايت، وإنشاء الخدمة 674,888 بايت. هذه أحجام ملفات على القرص. لم يُقَس زمن تحميل المستخدم أو حجم النقل المضغوط. سابقاً كان التعديل يفتح السجل الموجود في ذاكرة القائمة. في الاختبار الجديد فتح الرابط المباشر منتجاً في الصفحة الثانية بطلبَي منتجات محميين، وتضمّن الأول وحده المراجع. لم يطلب هذا المحرر بيانات أي قسم آخر. وفي اختبار التخطيط المشترك، استدعى التنقّل بين مسارين محميين فحص الجلسة مرة واحدة؛ واختفى المحتوى عند انتهاء الجلسة أو الخروج.

**شرط القبول على الإنتاج.** بعد نشر المالك نسخة الترحيل، تُطابق نسخة البناء ثم تُفحص عودة تسجيل الدخول إلى رابط تعديل مباشر، وقراءة محمية مباشرة من نطاق API، والتحديث وBack/Forward، والخروج. يظل قبول النسخة المنشورة السابقة مستقلاً عن هذه النتيجة.

## Final service gallery acceptance — 2026-12-28

The service-image blocker is closed for the Admin. This checkpoint supersedes the earlier gallery and readiness decisions below. Production evidence was collected after the [LAP-72 migration](https://linear.app/lap-store/issue/LAP-72) through fresh reads and an owner-authenticated isolated browser.

**Tested releases.** Local and GitHub `main` were `2a1165bc98db4e31cc21f7f83bdf21ab8095c017`. The owner confirmed that this commit was deployed to Admin production. `admin.pixelstoreonline.com` returned HTTP 200 and served Next build `bzqWyCc1YyCAsXGPvl-CO`. GitHub recorded [Vercel deployment `DJyqzGGM2MdnC5Qzt9k1tcnhFeGB` for this SHA](https://vercel.com/pixelstoresy2002-5692/pixel-store-admin/DJyqzGGM2MdnC5Qzt9k1tcnhFeGB) as successful. [Backend version](https://api.pixelstoreonline.com/api/version) reported `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. LAP-72 records a data migration on this release.

| Service | Admin list | Editor previews | First image / cover (owned image ID) |
| --- | --- | --- | --- |
| `cooling-solutions` | 5/5 decoded | 5/5 decoded | `f2112a9b-f828-43e2-a320-e68aa813f588` |
| `hardware-maintenance` | 5/5 decoded | 5/5 decoded | `cb23db68-e750-4542-b06e-7cdff23391f1` |
| `security-cameras` | 5/5 decoded | 5/5 decoded | `3cd10b9d-aa82-4739-9d01-5e113b27c3fe` |

After reloading production Admin, a separate authenticated `GET /api/admin/services` supplied the comparison data. All 15 unique images had natural dimensions of 1280×840 and positive rendered widths. Both language views matched each protected URL and localized alt in positions 0–4. All three editors matched the 15 owned IDs, URLs and pairs of alt fields; each editor was closed without saving. The first image of each gallery matched position zero. Fresh public `GET /api/content?section=services` and `GET /api/services/{slug}` agreed on all ordered URLs and bilingual alts, including all three covers. LAP-72 supplies the pre/post migration ID comparison and HTTP 200 delivery receipts; the current run independently checked browser decoding.

**Responsive and collateral checks.** Desktop (1440×900) and mobile (390×844) showed all 15 images in RTL and LTR with no horizontal page overflow. The Arabic mobile editor decoded the first gallery's five images on scrolling into view. Tablet portrait (768×1024) showed all 15 in RTL. In Admin, all five banners decoded at 1672×941. Family A's two gallery images decoded at 1254×1254 and matched the previously accepted owned IDs and cover order. LAP-72 separately compared stored public image references for all 27 products and five banners. No production content was changed or uploaded.

**Final local verification.** `npm test` passed 159/159 with zero skipped. TypeScript, ESLint, production build and `git diff --check` passed. Full `npm audit` reported zero findings across 464 dependencies. Building an isolated copy preserved the workspace `next-env.d.ts` hash; Next emitted its additional-lockfile warning for that copy. This checkpoint updates only the report and retains the pre-existing test changes.

| Decision | Result | Scope |
| --- | --- | --- |
| CLIENT DEMO READY | YES | Admin demo, including real service covers, galleries and gallery editors. |
| MVP OPERATIONAL READINESS | YES | Admin technical scope, including prior accepted production flows and the repaired galleries. |
| COMMERCIAL LAUNCH READINESS | NO | Owner approval of the commercial catalog, temporary demo content and retained QA asset remains outstanding. Shared storefront release decisions are separate. |

**Linear handoff.** LAP-56 is ready for closure. The Admin portion of LAP-60 passes visual acceptance. The scoped Admin portion of LAP-82 is complete with its previously accepted authentication, request and write evidence; exact historical mutation status codes remain unobserved. The shared LAP-60 and LAP-82 still require separate Customer/manual acceptance. LAP-54, LAP-55, LAP-58, LAP-96, LAP-97 and LAP-103 are Done per the owner. No Linear status was changed.

## Independent acceptance gaps — 2026-12-28

This checkpoint updates the release and issue decisions below. The earlier production receipts remain the evidence for the restored product and content changes and the single unattached READY upload.

### Production regression after the localhost fix

Local and GitHub `main` pointed to `2a1165bc98db4e31cc21f7f83bdf21ab8095c017`, which includes the loopback fix. GitHub recorded a successful [Vercel deployment for that commit](https://vercel.com/pixelstoresy2002-5692/pixel-store-admin/DJyqzGGM2MdnC5Qzt9k1tcnhFeGB). The production hostname served Next build `bzqWyCc1YyCAsXGPvl-CO` (HTTP 200). The public login HTML did not expose a Vercel deployment ID for an independent exact alias-to-SHA match. The [Backend version endpoint](https://api.pixelstoreonline.com/api/version) reported `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`.

The owner signed in on the isolated production tab. The dashboard still showed 27 total and 27 active products after reload. A direct authenticated read at `https://api.pixelstoreonline.com/api/admin/analytics` returned the matching counts. Production bundle `1hc2yif2bel2p.js` contained the Backend origin. Both `/api/auth/get-session` and `/api/admin/analytics` returned HTTP 404 on the **Admin** origin. Together these checks verify direct production routing and the absence of the localhost proxy at the tested paths. The browser returned to `/login` after sign-out. The browser checks used rendered results and authenticated read-back; individual browser request status codes were not captured.

### Remaining Linear issues

| Issue | Production evidence | Isolated coverage and acceptance decision |
| --- | --- | --- |
| LAP-54 — taxonomy | The earlier Family A product-to-Office association was saved and restored. The independent Office-to-Laptops edit through the tag editor has no live write receipt. | Versioned parent assignment and removal, self/direct-child restrictions, referenced archive rejection, conflict feedback and draft retention are covered. The tag-editor test adds a category on page two, removes another, preserves a third off-page ID, and verifies all three outcomes after the protected list reload. Frontend criteria pass. A live tag-side receipt, if required for closure, is limited to the previously authorized staging fixture. |
| LAP-55 — settings and requests | Protected settings read and historical request display were previously accepted. Commercial settings and customer requests were left untouched. | A stateful settings fixture verifies invalid rate feedback without a PATCH, correction, an explicit nullable field clear, the minimal versioned PATCH and persistence after reopening. Existing tests cover server-normalized values, the next version, conflicts, draft recovery, errors and retry. Request status/notes and historical snapshots have existing isolated coverage. Eligible for closure under the agreed fixture-based settings acceptance. The deployed request contract supports GET/PATCH only. |
| LAP-103 — managed media | Previously accepted one authenticated upload, READY library read, delivery and four picker surfaces. Existing gallery and variant references were observed. Live attachment PATCH was not exercised. | Product cover/order, variant-owned references and detach restrictions, category/HERO/PROMO image selection and READY filtering are covered. The new service test attaches READY media, moves it to the first position, reloads, then detaches the original association. The second PATCH uses the returned owned image ID and current version, omits unrelated fields and issues no asset deletion. Upload and frontend attachment criteria pass with separate live and fixture evidence. |
| LAP-56 — offers, banners and services | Prior content writes and restoration stand. In the current Admin build all 15 service previews still show unavailable. Each protected service row (cooling, maintenance, cameras) has five root-relative delivery paths, ordered 0–4, with Arabic and English alt text on every image. | Remains open for Backend/content delivery. After the Backend owner replaces the references, verify all 15 actual previews against service, order and alt text. |

LAP-58, LAP-96 and LAP-97 are Done. LAP-30/46 retain their earlier UI evidence and backlog status. No issue status was changed. No production business write, upload or new staging environment was needed for this checkpoint.

### Verification and readiness

The changes in this checkpoint are isolated tests and this report. The full suite passed **159/159** with zero skips. The four focused taxonomy, media and settings checks passed. TypeScript, ESLint and `git diff --check` passed. The last production build and zero-finding npm audit are from the previous checkpoint. The application and dependency files were unchanged in this follow-up.

| Decision | Result | Remaining action |
| --- | --- | --- |
| CLIENT DEMO READY (full scope) | NO | Backend/content owner must restore the 15 service images for the client-facing walkthrough. |
| MVP OPERATIONAL READINESS (full scope) | NO | Recheck image delivery in the Admin after the content fix. The separate taxonomy and media evidence limits are recorded above. |
| COMMERCIAL LAUNCH READINESS | NO | Recheck complete operational acceptance and obtain the owner's commercial decision on prelaunch content and the retained QA asset. |

## Final acceptance result — 2026-12-28

This result supersedes the earlier pending-write and restoration checkpoints below.

**Release.** Local `main` and the live GitHub `main` both identified `b7b657cb887068115ff49ed982559bab7c3c7e25`. The production Admin returned HTTP 200 and the same Next build ID `ioqifaBExw8liasGmPAI4` previously mapped by the owner to Vercel deployment `FNVz4AqD3P5wdNCTYzGqw2vgFNhi`. Production `GET /api/version` returned 200 with `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. The localhost proxy is an uncommitted working-tree change. The browser exercised the deployed Admin origin and its direct API, and the automated suite exercised the current local tree.

### Production write receipts and restoration

All business edits used the existing production Admin forms, stable record IDs and versioned PATCH flow. The browser exposed the form outcome and independent authenticated GET responses. Exact PATCH and upload POST status codes were unobserved. The earlier product PATCH was never replayed to obtain its status.

| Record | Persisted change and final evidence |
| --- | --- |
| Family A, `17fdcef9-9f6d-478d-b540-651fc797e63a` | Preflight exactly matched the last accepted write at `2026-12-28T14:46:36.693Z`. Restored visibility, removed Office and reversed the first-two variant swap in one save. A read during completion briefly showed the old version; subsequent protected GET showed the restored version `15:28:12.484Z` and public GET returned the expected slug. No second save was sent for this restoration. |
| Variant and gallery detail | Restored IDs in order: `5c45e4ec-b1c2-403f-929d-beade6379021`, `42eb8707-9763-4bd1-991b-c3659c592e6d`, `c1834bf9-2ed3-4f6d-a527-2bb3b7dfdd51`. Prices 2000/2500/3000 USD cents and stock IN_STOCK/ON_REQUEST/OUT_OF_STOCK matched the baseline. All three remained active. Gallery IDs `5ac86629-af03-4655-8a3b-a14d9f800084` and `a279afc5-e56a-47ea-9359-2c6913386089` retained their order; the first variant retained the second image override. The other variant changes were limited to order and server timestamps. |
| LAP-97 attributes | After the initial restoration, hid only Family A to keep temporary QA content off the storefront. Added the existing Weight pair `aaa1a806-4c65-4bd7-adf5-28b47b599683` / `e8bb649a-8723-4353-b0da-7e2fc70d2629`. Protected readback at `15:29:20.003Z` differed only in attributes and parent timestamp; association ID `f18b044c-49fa-4648-aef8-befa4bf3c4c1` persisted on reopening the editor. Removed that association and restored visibility. Final protected version `15:29:46.813Z` matched the first restored DTO in every field except `updatedAt`, including empty attributes/tags, variants and gallery. Public detail returned the correct visible slug and zero attributes. No canonical record was created. |
| LAP-54 taxonomy | The production product-to-Office relationship and its removal were verified by protected reads. The independent Office-to-Laptops category update remains staging-only per owner approval. No authorized staging target or matching fixture was supplied. |
| Offer `68bb34b3-c8cc-4e72-8104-2972ef7e9300` | `PATCH /api/admin/offers`: null → temporary English description → null. Protected reads confirmed versions `15:30:30.492Z` and `15:30:33.381Z`. The complete restored row differed only by `updatedAt`, including price, product, enabled state and schedule. |
| HERO `bea8fd31-d033-43c7-ba76-dd2b30d5d98d` | `PATCH /api/admin/banners`: temporary English subtitle → original stored subtitle. Protected readback versions `15:30:45.451Z` and `15:30:49.170Z`. Final comparison differed only by `updatedAt`, including image, destination and ordering. |
| Cooling service `18d20e93-ccbd-4bb5-b317-29beca90e8ff` | `PATCH /api/admin/services`: temporary English short description → original full text. Protected readback versions `15:31:02.201Z` and `15:31:06.031Z`. Final comparison differed only by `updatedAt`, including gallery, highlights and workflow. |

### ManagedMedia

The protected list contained 15 records before upload, with no PNG of the fixture size. Submitted the previously approved `qa/fixtures/lap-103-acceptance.png` once through the Admin form (`POST /api/admin/media`). The form used its existing per-attempt idempotency handling. No retry was performed. The “Image saved” receipt and protected list agreed:

| Field | Observed value |
| --- | --- |
| ManagedMedia ID | `d3b2a788-1987-4c2c-9fb6-5723516a54ae` |
| Public ID | `pixel-store/prelaunch/d3b2a788-1987-4c2c-9fb6-5723516a54ae` |
| Type, size and status | `image/png`, 3,172 bytes, READY; list grew from 15 to 16 with exactly one new ID. |
| Delivery | The receipt and library both decoded the [returned PNG](https://res.cloudinary.com/eg8a5nuc/image/upload/v1798472168/pixel-store/prelaunch/d3b2a788-1987-4c2c-9fb6-5723516a54ae.png) at 32×32. Independent HEAD returned HTTP 200 with `image/png`. |
| Association state | ID visible in product, category, banner and service media pickers. The cooling gallery was at capacity and its Add control was disabled. No picker selection or association save was made. Retain the single unattached QA asset. |

### Regression checks and release decisions

The final protected analytics snapshot returned 27 total/active products, 2 requests, 2 active offers and 3 active services. The Scheduled filter matched the single scheduled offer; the other offers were two ACTIVE and one EXPIRED. Both cancelled inquiries remained untouched, with their historical SKU and SYP amounts present. Settings displayed the stored Arabic store name. English LTR and Arabic RTL were observed. The earlier accepted responsive, loading, empty and error checks still apply. The final RTL browser measurement was 1280 CSS pixels, so the earlier 360-pixel check supplies the narrow-screen evidence. Final production sign-out returned the browser to login, `get-session` returned null and analytics returned `ADMIN_AUTH_REQUIRED`.

The local proxy fix was separately browser-verified on localhost with the deployed `pixel-store-admin` cookie namespace: fresh sign-in, reload, current session/user, protected analytics, sign-out and protected denial. Final verification passed TypeScript, ESLint, **157/157 tests** with zero skipped, production build, full npm audit (zero findings, 464 dependencies) and `git diff --check`. The production routes manifest had zero rewrites. The isolated build emitted a temporary second-lockfile warning. The existing workspace `next-env.d.ts` SHA-256 was preserved. No source files were changed in this acceptance run.

| Decision | Result | Outstanding acceptance |
| --- | --- | --- |
| CLIENT DEMO READY (full scope) | NO | All 15 service gallery previews still display “Image unavailable”. The three services each return five root-relative SVG paths, with positions 0–4 and English alt text on all five. HEAD for the returned `/assets/services/cooling-1.svg` again returned 404 on both Admin and API origins. Backend/content owner must supply valid delivery references; recheck all 15 previews, order and alt text in Admin. |
| MVP OPERATIONAL READINESS (full scope) | NO | Product, variant, attribute, content-text and media writes passed. Service image delivery is unresolved. If separate taxonomy-side write acceptance is required, the owner must supply the authorized staging copy of Office and Laptops. |
| COMMERCIAL LAUNCH READINESS | NO | Full-scope operational acceptance remains open. The prelaunch test content and retained QA asset require the owner's commercial release decision. |

**Linear recommendation.** LAP-96/97 product acceptance, LAP-103 upload/library/pickers, LAP-55 requests/settings and LAP-58 analytics are eligible for closure within the agreed MVP scope. Record the passed product and taxonomy relationship on LAP-54; leave any required standalone taxonomy acceptance pending staging. Record offers, banners and service text as passed on LAP-56 and keep the service-gallery delivery item open. Prior LAP-30/46 UI checks retain their existing acceptance. No Linear status was changed. The owner may review and commit the separate localhost fix when desired. All temporary business edits have been restored, and no further production cleanup was authorized.

## Post-remediation production acceptance — 2026-12-28

The checkout started clean on `main` at `b7b657cb887068115ff49ed982559bab7c3c7e25`. The owner confirmed in Vercel that `admin.pixelstoreonline.com` is the production alias of the [successful deployment for this SHA](https://vercel.com/pixelstoresy2002-5692/pixel-store-admin/FNVz4AqD3P5wdNCTYzGqw2vgFNhi). The hostname served Next build `ioqifaBExw8liasGmPAI4`. The deployed revision pins the remediated dependencies.

Production `GET /api/version` reported `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. Swagger, OpenAPI 3.1.0 (API 1.0.0) and Postman returned 200. The latter two published the same 33 method/path pairs. Anonymous reads returned 200/null for `/api/auth/get-session` and 401 `ADMIN_AUTH_REQUIRED` for products and analytics.

### Live reads on the Admin production hostname

The isolated browser initially retained its authorized session across a full reload and module navigation. The owner then requested a fresh sign-in test. After signing out, the same browser reached `/login`, returned literal null from `get-session` and received `ADMIN_AUTH_REQUIRED` from protected analytics. The owner signed in directly from the blank login form. The dashboard reappeared on the production origin, survived reload and returned the protected product list.

| Module | Current acceptance evidence |
| --- | --- |
| Dashboard | The authenticated analytics snapshot at `2026-12-28T14:36:38.460Z` and UI agreed on 27 total and active products, 2 requests, 2 active offers, 3 active services and status counts 0/0/0/0/2. The UI rendered a zoned snapshot time. |
| Products and taxonomy | Protected product pages returned 20 + 7 records. The UI reached page 2, changed price sorting, returned zero results for an unmatched search and reset to 27. All 20 category, 12 brand and 4 tag IDs appeared in the corresponding UI lists. Category choices included parent/child paths. |
| Variants and attributes | Family A matched the active, untagged, empty-attribute baseline. Its three ordered stable variant IDs, distinct prices and availability, image override and two gallery IDs appeared in the editor. The canonical index returned five pairs including the approved Weight IDs. The create draft showed the hidden-create notice and retained Arabic text across a language change. The draft was cancelled. |
| Media | The protected list returned 15 READY records. The library displayed all 15 IDs and their previews decoded. The approved original PNG has signature 89504e470d0a1a0a, dimensions 32×32, RGB8, 3,172 bytes and SHA-256 `c3f1ae1047839d1b5b5b1c5b536e71fe4549b401333413829974727d81d615fd`. No baseline media record had both this MIME and size. |
| Offers and banners | All four offer IDs and five banner IDs matched. The approved offer editor exposed its schedule, enabled flag and price of 8,200 cents. The HERO editor showed the subtitle, destination, order and picker. All five banner previews decoded. |
| Services | All three IDs matched. The cooling editor exposed its five gallery rows, bilingual content, featured flag, highlights and workflow. Each service returned five root-relative `/assets/services/*.svg` paths. The UI showed “Image unavailable”. A HEAD for the actual `/assets/services/cooling-1.svg` returned 404 on both Admin and API origins. The data owner must supply verified delivery URLs or an authoritative asset origin before demonstrating these galleries. |
| Settings and requests | The twelve settings values, including blanks for nullable fields, matched the protected data. The CANCELLED filter returned the two retained inquiries. The UI displayed both historical SKUs, SYP amounts and exchange rates, with a variant snapshot on one. Neither inquiry was edited. |

Desktop Arabic RTL and English LTR navigation worked. At a 375-pixel viewport, the inspected lists and bilingual product editor stayed within the document width. Keyboard Tab moved focus from Overview to Products. The browser showed loading and empty states and reported no warning/error console entries during the sampled navigation. Live conflict, forbidden-role and failure states require a suitable scenario; they remain covered by isolated checks where applicable.

TypeScript, ESLint, 147/147 tests (zero skipped), production build and full npm audit passed. Audit reported zero findings across 464 dependencies. The installed root versions were `better-auth@1.7.16` and `postcss@8.5.23`. The build preserved the original `next-env.d.ts` SHA-256. No application or dependency change was needed for these checks.

**Write acceptance checkpoint.** The owner approved the bounded production batch and agreed to monitor HTTP statuses. All approved records were present. Independent taxonomy-side edits remain staging-only. The baseline offer description was null, and the banner subtitle and service short description were populated.

1. Family A (`17fdcef9-9f6d-478d-b540-651fc797e63a`), product PATCH from version `2026-12-26T01:30:05.443Z`: submitted once. Protected readback version `2026-12-28T14:46:36.693Z` confirmed hidden, Office tag attached and the first two variants exchanged. Only visibility, tags, variant ordering and server timestamps changed; variant IDs, prices, availability, gallery, representative and other product fields matched the baseline. The observed new state requires restoration. The exact HTTP status awaits the owner's Network or Backend log observation. The next attribute edit is an unsaved draft.

**Decisions at this checkpoint.** Full client demo: NO (service galleries unavailable; fresh post-remediation sign-in and sign-out cycle pending). Operational MVP: NO (bounded writes, restoration and one retained READY upload pending). Commercial launch: NO (operational acceptance and usable service assets pending). For Linear, record the analytics and historical reads on LAP-58/55, the product and taxonomy reads on LAP-54 and the variant/attribute reads on LAP-96/97. Keep live write acceptance open on LAP-54/56/96/97/103 and track the service image origin on LAP-56. No Linear records were changed. The only modified repository file is this report. `git diff --check` passed.

## Dependency security remediation — 2026-12-28

The Phase 6 audit below describes the accepted deployment at `1b8d0d7`. The local remediation targets the two affected direct packages.

| Package | Applicable scope and selected fix |
| --- | --- |
| `better-auth` 1.7.12 → 1.7.16 | The advisory concerns server-side phone-number verification. This Admin imports the React client and uses email sign-in, session reads and sign-out. The API owns the session cookie. 1.7.16 is the first patched stable release and declares support for Next 16 and React 19. Backend exposure depends on its own installed version and enabled plugins; if it uses the phone plugin, the Backend owner should review previously stored unverified numbers as directed by the advisory. [Better Auth advisory](https://github.com/advisories/GHSA-q747-mqgr-4gh7) |
| `postcss` 8.5.3 → 8.5.23 | The direct dev dependency was affected by four advisories in the baseline audit. The application processes repository CSS during builds. No Admin feature accepts CSS for processing. 8.5.18 addresses the reported traversal finding, while 8.5.23 also covers the later source-map advisory. Next 16.4.5 already depends on exactly 8.5.23; the Tailwind PostCSS plugin resolved its own 8.5.34. [Traversal advisory](https://github.com/advisories/GHSA-r28c-9q8g-f849) · [Follow-up advisory](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) |

**Authentication contract.** Production API release `f42833ec64588a6a5d147d881fd910feaaf71123` publishes Better Auth GET/POST handlers at `/api/auth/{path}`. A signed-out session read returns null, and browser POSTs require a trusted Admin origin. After an authorized deployment, use one isolated session on the approved Admin origin: sign in by email, verify the dashboard and one protected GET after a reload, then sign out and verify the session is null and the protected GET returns 401. The separate Phase 6 content-write/upload plan still requires owner authorization.

**Lockfile review.** The root manifest changes only the two exact pins. Better Auth's pinned core, five adapters and telemetry move to 1.7.16, with `@better-auth/utils` 0.5.1, `@better-fetch/fetch` 1.3.3 and `better-call` 1.4.5. Next reuses the root PostCSS 8.5.23. Tailwind's nested copy and the previously locked versions of `jose`, `@noble/hashes` and `kysely` are preserved. The installed tree matches the reviewed lockfile and passes `npm ls --all`.

**Verification and readiness.** The full npm audit went from two high-severity packages to zero findings at every severity. TypeScript, ESLint, all 146 existing tests plus one new SDK contract regression (147 total), production build and `git diff --check` passed. The SDK regression ran against both the old and new versions with isolated transport. It checks the methods, three auth URLs, sign-in body, included credentials and null-session handling. The new SDK also performed an anonymous, read-only session GET against production and received HTTP 200/null. The isolated build produced a temporary duplicate-lockfile warning; the workspace `next-env.d.ts` retained its SHA-256. The Admin dependency patch is ready for commit and an authorized deployment. Production remains on the previously accepted build until deployment, with authenticated regression checks pending.

## Phase 6 acceptance — 2026-12-28

**Release evidence.** The checkout started clean on `main`, with HEAD and the local `origin/main` reference at `1b8d0d7d4e8795b746db5d40cb71791310c11e89`. Production API `GET /api/version` returned 200 and `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. OpenAPI 3.1.0 (API 1.0.0), Postman and Swagger returned 200. The 33 method/path pairs agree after accounting for Postman's double-braced path variables. The local client uses the default `https://api.pixelstoreonline.com`; the published frontend bundle contains that origin. Better Auth and protected API calls use included credentials.

On 2026-12-28 the owner confirmed in Vercel that the Production Deployment serving `admin.pixelstoreonline.com` runs commit `1b8d0d7`. The [GitHub status for that commit](https://api.github.com/repos/pixelstoresy2002-netizen/pixel-store-admin/commits/1b8d0d7d4e8795b746db5d40cb71791310c11e89/status) records a successful [Vercel deployment](https://vercel.com/pixelstoresy2002-5692/pixel-store-admin/HA1za1yTyFUDtgqEAYRHxytze4d8). The authenticated read and UI checks below are accepted for this production frontend revision.

**Authentication.** An isolated Codex browser at `https://admin.pixelstoreonline.com` initially showed the session guard. One owner-operated login opened the dashboard. Authenticated GETs on the same-site API returned data envelopes for every module below. Separate anonymous checks returned 200/null on `/api/auth/get-session` and 401 `ADMIN_AUTH_REQUIRED` on all protected lists, settings and analytics. Responses allowed the exact Admin origin with credentials. This run exercised authorized reads; write-origin enforcement was not exercised. No session secrets were copied.

| Module | Authenticated browser and API comparison |
| --- | --- |
| Overview | All ten displayed values agreed with `GET /api/admin/analytics`: 27 products, 27 active, 2 requests, 2 active offers, 3 active services; NEW/CONTACTED/IN_PROGRESS/COMPLETED/CANCELLED = 0/0/0/0/2. The UI showed a zoned server snapshot time. |
| Products and variants | `GET /api/admin/products` returned 27 records across two pages. All 20 first-page SKUs matched the UI. The family A editor showed the three returned variant values and both owned gallery IDs. Its temporary English-name draft survived switching to Arabic and was cancelled locally. |
| Taxonomy | All visible record IDs matched `GET /api/admin/taxonomy/{kind}`: 20 categories, 12 brands and 4 use-case tags. The category list displayed parent relationships. |
| Attributes | `GET /api/admin/attributes` returned five canonical pairs. A displayed picker pair matched the definition ID, value ID and labels. The family A empty state and the stored name/value on product `PXL-ACC-001` matched the product responses. |
| Managed media | All 15 IDs in `GET /api/admin/media` appeared in the library; all returned READY. The product editor exposed the READY picker and owned images. The library showed its loading state. PENDING feedback remains covered by isolated tests. |
| Offers | Four IDs matched `GET /api/admin/offers` (two ACTIVE, one SCHEDULED, one EXPIRED). The test offer editor matched its product, exact schedule and integer-cent price. An unmatched search showed the empty state and reset restored the list. |
| Homepage banners | Five IDs matched `GET /api/admin/banners`. HERO and PROMO filters displayed precisely their three and two records. The temporary HERO editor showed the existing image, kind, title and READY picker. |
| Services | Three IDs matched `GET /api/admin/services`. The cooling service editor exposed five ordered gallery rows with English alt text, the picker and structured content controls. |
| Settings | All twelve displayed editable values matched `GET /api/admin/settings`, including the documented null-to-blank presentation. |
| Customer requests | `GET /api/admin/customer-requests?status=CANCELLED&limit=2` returned the two retained inquiries. For each, product SKU/name and historical USD/SYP/rate values matched the filtered UI; one carried a variant snapshot and the other was simple. Both were left untouched. |

**Visual and interaction checks.** At desktop size (1280-wide browser) the Arabic overview showed the right sidebar and aligned metric cards. The English product table and editor fit the available 1265 CSS pixels. On the narrow browser surface (346 CSS pixels measured), navigation stacked above the content, with no document-level horizontal overflow on the inspected product editor, taxonomy, media, content, settings and requests screens. Tab moved focus from Overview to Products with a visible ring. Observed Arabic RTL, English LTR, labelled forms, expandable pickers, loading, empty and reset states. Editing occurred inline. No modal focus trap was encountered. Session denial was observed before login. Save success, validation/conflict announcements, uncertain outcomes and upload PENDING/retry are covered locally; no live failure was forced.

### Consolidated write proposal — awaiting explicit owner authorization

Use only an owner-approved same-site test environment and fixtures. The IDs below were observed in production; on staging require the owner to confirm the corresponding fixture and baseline. Skip any absent or drifted fixture. Before each change, capture the original editable fields, association IDs, gallery, variants and version through protected GET. All PATCHes include the ID and the latest `expectedUpdatedAt`. Expect 200 with the matching full `data.item`, then verify with the same protected list GET. Restore only our changes, using the version confirmed for our edit. On a concurrent change, stop and reconcile with the owner.

| Record | Proposed operation, expected readback and restoration |
| --- | --- |
| Family A, `pixel-prelaunch-demo-family-a`, ID `17fdcef9-9f6d-478d-b540-651fc797e63a` | One bounded sequence on the test copy via `PATCH /api/admin/products`. **1.** From the confirmed active, untagged, three-variant baseline, set `isActive:false`, attach the existing Office tag `4e80754b-f58d-45a3-b290-eebf9c7cdf29` via `useCaseTagIds`, and swap the order of the first two variants. Keep all three stable IDs, prices, stock, images and active flags. **2.** On this hidden product with an empty attribute baseline, send only `attributeConfiguration:{createMissing:false,items:[{definitionId:"aaa1a806-4c65-4bd7-adf5-28b47b599683",valueId:"e8bb649a-8723-4353-b0da-7e2fc70d2629",sortOrder:0}]}` plus ID/version. This Weight pair is temporary QA data. Check its returned association ID and preservation of variants, tags, gallery and extra specs where exposed. **3.** Restore the original variant order and empty tag list while still hidden; omit the attribute configuration and verify the same association ID survives. **4.** Restore the confirmed empty attributes with `items:[]`, `createMissing:false` and restore the original `isActive:true`. Check all original associations and ordered variant IDs through `GET /api/admin/products`; verify visibility via `GET /api/products/pixel-prelaunch-demo-family-a` in the target environment. No price edits. Stop on a publication gate or offer conflict. |
| Taxonomy relationship, Office tag `4e80754b-f58d-45a3-b290-eebf9c7cdf29` | If independent taxonomy-side write acceptance is required, use the staging copy only. `PATCH /api/admin/taxonomy/use-case-tags`: append existing Laptops category `64fa542b-9889-476a-9738-30e7f09cc6e0` to its full original `categoryIds` set if absent. Verify via `GET /api/admin/taxonomy/use-case-tags`, then restore the exact original set. The product step already tests product-to-tag association. |
| Temporary offer `68bb34b3-c8cc-4e72-8104-2972ef7e9300` | `PATCH /api/admin/offers` with `descriptionEn:"Phase 6 acceptance offer"`. Verify via GET that product ID, schedule, price and enabled state are preserved. Restore the original description, including null. |
| Temporary HERO `bea8fd31-d033-43c7-ba76-dd2b30d5d98d` | `PATCH /api/admin/banners` with `subtitleEn:"Phase 6 acceptance banner"`. Read back with `GET /api/admin/banners?kind=HERO`; verify unchanged image public ID, order, destination and visibility. Restore original subtitle, including null. |
| Cooling service `18d20e93-ccbd-4bb5-b317-29beca90e8ff` | `PATCH /api/admin/services` with `shortDescriptionEn:"Phase 6 acceptance service"`. Read back with `GET /api/admin/services?q=cooling-solutions`; compare image IDs/order/alt text, highlights, steps and visibility. Restore original short description, including null. |
| Fresh fixture [lap-103-acceptance.png](qa/fixtures/lap-103-acceptance.png) | Submit exactly these 3,172 bytes, 32×32 RGB8 PNG, as a single multipart `file` to `POST /api/admin/media` with one new UUID `Idempotency-Key`. SHA-256 `c3f1ae1047839d1b5b5b1c5b536e71fe4549b401333413829974727d81d615fd`. Expect 201 and the receipt ID, public ID, URL, MIME and size. Verify READY, MIME and size via `GET /api/admin/media` and the normal Admin preview. Retain one unattached QA asset with owner approval. No API deletion is documented. |

**Stop conditions.** Stop on an unexpected role, origin or release, 400/401/403/404/409, version drift, changed IDs, incomplete receipts, unexpected collateral changes, network failure or 5xx. Record the sanitized request ID, read back and reconcile; never blindly repeat a mutation or overwrite someone else's changes. For the upload, reconcile PENDING before any replay. At most one separately authorized retry may reuse the same bytes and UUID; a completed replay returns 200 with the same ID. Stop on key conflict. No commercial price/rate/contact changes, request mutations, new inquiries or additional provisioning are part of this plan.

**Local checks and release decision.** TypeScript, ESLint and all 146 isolated tests passed. Production build passed in an isolated copy with the temporary duplicate-lockfile warning. The original `next-env.d.ts` SHA-256 was preserved. Read-only `npm audit` exited 1: two high-severity packages, zero critical. For `better-auth@1.7.12`, npm suggests 1.7.32 ([advisory](https://github.com/advisories/GHSA-q747-mqgr-4gh7)). For build dependency `postcss@8.5.3`, npm suggests 8.5.35 ([advisories](https://github.com/advisories/GHSA-r28c-9q8g-f849)). The acceptance report and fixture are ready for review. Full release sign-off still requires a decision on those advisories and separate owner authorization and completion of the bounded write/upload plan. Recommended Linear updates: mark read/UI acceptance passed on LAP-54/55/56/58/96/97/103, analytics and historical request reads accepted, and remaining write/upload acceptance pending on the relevant tickets. Track dependency remediation separately. No Linear updates were executed.

Phase 6 changed this report and the PNG fixture only. `git diff --check` passed with a line-ending warning. The fixture's PNG signature, chunk CRCs and 32 decoded RGB scanlines were independently checked.

## Deployment and safety

- On 2026-12-27, the production `GET /api/version` returned `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. No API base URL override was present in the shell or a local environment file. Built clients check their own configured API origin.
- OpenAPI 3.1.0 (API version 1.0.0) and Postman listed the same 33 method/path pairs. Swagger returned HTTP 200. The Postman initial variant example omits IDs and images. Its update example supplies a stable variant ID and `expectedUpdatedAt`.
- Every Admin product, request, resource, settings and upload mutation checks the configured API release before sending. Atomic variant creation also checks the published request schema. Its hidden-create guarantee is attested for the reviewed releases. Wording changes in operation descriptions do not affect the runtime check.
- Release reads omit credentials, disallow redirects and bypass caches. Protected operations retain Better Auth and the central credentialed API client. For version reads the API echoed both tested Admin origins (`http://localhost:3001` and `https://admin.pixelstoreonline.com`); the public OpenAPI allowed `*`.

### Maintaining the release list

1. Read the configured origin's `/api/version`, `/openapi.json` and `/postman-collection.json`. Compare methods, payloads, responses, error codes and concurrency with the last reviewed release.
2. Confirm behavior that schemas cannot prove (including atomic inactive creation and omitted-field preservation) with the Backend release owner or reviewed source. A matching operation count alone is insufficient.
3. Add the exact reviewed SHA in `src/lib/backend-version.ts` and cover it in the release tests. The list includes the previously reviewed `edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005` for compatible rollbacks. Remove revoked builds. Unknown builds, malformed identity and unverifiable origins block writes.
4. Run the isolated tests and authorized reads. Record the evidence here. Exercise write acceptance separately in an authorized environment.

## Module status

| Module | Implementation | Endpoints |
| --- | --- | --- |
| LAP-54 taxonomy | Categories, subcategories, brands and use-case tags: paginated lists, filters, create, edit and archive via active state. Category parent/media IDs and tag category IDs use the documented fields. | `GET`, `POST`, `PATCH /api/admin/taxonomy/{kind}` |
| LAP-54 products | Existing editor plus versioned simple-product price, merchandising, laptop-specification and use-case-tag updates. Product gallery and attributes preserve omitted associations and version tokens. | `GET`, `POST`, `PATCH /api/admin/products`; `GET /api/admin/taxonomy/use-case-tags` |
| LAP-103 media | Managed-media list and guarded JPEG/PNG/WebP upload with size and signature checks, an idempotency key, and PENDING handling. Product and service galleries support ordered attachment of READY media, existing image IDs, alt text and detach without asset deletion. | `GET`, `POST /api/admin/media`; `PATCH /api/admin/products`; `PATCH /api/admin/services` |
| LAP-56 | Protected Admin lists and create/edit/archive or disable flows for offers, banners and services. Service highlights, workflow and gallery updates are supported when existing data can be safely hydrated. | `GET`, `POST`, `PATCH /api/admin/offers`, `/api/admin/banners`, `/api/admin/services` |
| LAP-55 | Protected singleton settings read/update with optimistic concurrency; request status and notes retain existing versioned updates and historical snapshots. | `GET`, `PATCH /api/admin/settings`; `GET`, `PATCH /api/admin/customer-requests` |
| LAP-58 | Protected aggregate counts and status breakdown with loading, error and retry states. Offer count semantics follow the published snapshot definition. | `GET /api/admin/analytics` |
| LAP-96 / LAP-97 | One atomic hidden create. Existing variant families can change visibility via a single versioned PATCH subject to backend publication and offer checks. Attribute changes preserve stable association IDs, order, and omitted fields. | `POST`, `PATCH /api/admin/products`; `GET /api/admin/attributes`; `GET /api/version` |

## LAP-54 Phase 2 — products and taxonomy (2026-12-27)

| Area | Verified behavior |
| --- | --- |
| Products | Protected search, category/brand/condition/visibility filters, five sort keys, both directions and pagination. After a save, the list reloads the current query and recovers the last available page when the result set shrinks. |
| Creation and lifecycle | Arabic-first create with optional English and optional SKU override. The simple-product follow-up uses the returned product as its baseline and only applies requested visibility, stock or condition changes. Existing legacy SKUs can remain unchanged. Product visibility uses a versioned PATCH. |
| Product references and fields | Product filters can include inactive references. The editor offers active replacements and preserves existing associations. Existing controls cover integer-cent prices, up to 20 use-case tags, merchandising, nullable laptop specs and the ordered gallery. Gallery updates retain stored ordering and association IDs. |
| Taxonomy | Categories, subcategories, brands and use-case tags support protected listing, create and versioned update/archive. Creation sends the chosen visibility explicitly. The active category picker supports search, paging, changing/removing a parent and selecting/removing tag associations across pages. It excludes self and direct children as parent choices. The server checks deeper cycles, active references, duplicate identifiers and archive constraints. Conflicts retain drafts and expose a discard-and-reload action. |

- Production identity matched `f42833ec64588a6a5d147d881fd910feaaf71123`. OpenAPI 3.1.0 (API 1.0.0) and Postman each listed 33 operations, including the same product/taxonomy methods. The product schemas are `AdminProductList`, `AdminProductCreateInput`, `AdminProductUpdateInput` and `AdminProduct`. The taxonomy schemas are `AdminTaxonomyList`, `AdminTaxonomyCreate`, `AdminTaxonomyUpdate` and `AdminTaxonomyRecord`.
- Protected endpoints: `GET|POST|PATCH /api/admin/products` and `GET|POST|PATCH /api/admin/taxonomy/{kind}` for `categories`, `brands` and `use-case-tags`. Writes use the existing release check. Product/gallery/tag edits and taxonomy updates retain `expectedUpdatedAt`. The published lifecycle uses `isActive`; hard DELETE is undocumented.
- Public reads: `GET /api/content?section=catalog` returned 20 categories, 12 brands and 4 use-case tags. `GET /api/catalog?limit=1` initially returned 503 `CATALOG_UNAVAILABLE`, then 200 with one item. Counts describe public data only. Anonymous Admin list reads for products and all three taxonomy kinds returned 401 `ADMIN_AUTH_REQUIRED`.
- Acceptance: use an authorized Admin session to verify populated references, parent/tag selections and visibility in both languages. Verify persistence, protected error responses, archive/reference rejection and concurrent updates in authorized staging. No production data was written or uploaded.

## LAP-103 Phase 3 — managed media (2026-12-27)

Production `GET /api/version` identified `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. OpenAPI 3.1.0 (API 1.0.0), the Postman collection and Swagger returned HTTP 200. The published specification has 33 operations.

| Workflow | Integration |
| --- | --- |
| Library | Protected `GET /api/admin/media` accepts `page` (1–10000) and `limit` (1–50). The Admin requests 20 per page. Both READY and PENDING appear in the library. Attachment pickers show READY entries on each returned page. The contract exposes pagination only, with no media DELETE. |
| Upload | Protected `POST /api/admin/media` requires an allowed origin. The browser sends one multipart `file` through the central credentialed client after validating JPEG/PNG/WebP MIME, signature and the 3 MiB cap. The server chooses the Cloudinary ID. A 201 creation or 200 replay returns `data.item.{id,publicId,url,mimeType,sizeBytes}`; status is confirmed by listing. The UI shows the receipt independently of the subsequent list refresh. |
| Product and service galleries | Versioned `PATCH /api/admin/products` or `PATCH /api/admin/services` sends the complete ordered `galleryConfiguration.items` only when changed, maximum five. Existing entries use owned image `id`; new entries use READY `mediaId`. Nullable `altAr` and `altEn` allow 500 characters each. Empty list detaches all, subject to server reference checks. |
| First product image and variant override | “Make first image” moves the selection to position zero. The public demo's primary image matched its first gallery entry; the contract exposes no separate cover-write field. The variant override uses a saved, owned ProductImage ID (or null); a newly attached image must first be saved to receive that ID. Removing a still-referenced image is blocked. |
| Category and banners | `POST/PATCH /api/admin/taxonomy/categories` and `POST/PATCH /api/admin/banners` accept a selected READY `mediaId`. Category removal is explicit `mediaId: null`; HERO/PROMO creation requires an image. Unchanged associations are omitted on PATCH. Each update keeps `expectedUpdatedAt`. |

**Retry boundary.** Each submitted logical upload gets a random UUID. An unresolved attempt is indexed by configured API, Admin, MIME and file-byte digest. Reselecting identical bytes recovers the same key. Session storage survives reload in the same tab; if it is unavailable, memory covers the current app lifetime only. A confirmed receipt ends the attempt. PENDING requires owner reconciliation before a manual same-key retry. A 409 key conflict is reported without rotating the key or automatically repeating the request.

**Live reads.** An anonymous media list request returned 401 `ADMIN_AUTH_REQUIRED`. The owner's count of 15 READY records has not been independently verified. Public product `pixel-prelaunch-demo-family-a` returned 200 with a two-image gallery; HEAD on its returned primary Cloudinary delivery URL returned 200 `image/jpeg`. This checks public delivery only. No live upload, attachment or deletion was executed.

### One fresh upload — proposed for owner approval

1. Use one original 32×32 RGB PNG of four solid-color squares, `lap-103-acceptance.png`, with filter 0, one uncompressed DEFLATE block and no metadata (3,172 bytes). Confirm authorization, target environment and retention before selecting it.
2. From the approved Admin origin with an allowlisted session, submit one multipart `file` to `POST /api/admin/media` with one UUID `Idempotency-Key`. Record the environment, request ID and managed-media ID, without cookies or credentials.
3. Expect HTTP 201 with the five receipt fields. Find the returned ID on the protected list and confirm READY, PNG MIME and size. Check the returned HTTPS Cloudinary delivery URL by HEAD or normal image preview (200, decodable PNG). Leave the asset unattached.
4. On an ambiguous result, inspect the request ID/list first. At most one owner-authorized replay of the identical bytes with the original UUID is allowed in this plan. A previously completed upload returns 200 with the same managed ID. Stop on PENDING (503) for manual reconciliation or on key conflict (409); never issue a fresh key to force a result.
5. Local validation rejects oversized or mismatched files before POST. Documented server failures include 400 invalid input/image, 413 size, 415 type, 401/403 auth/origin and 503 configuration/availability. No negative live uploads are part of the test. Retain the unattached record as a named QA fixture. Any cleanup requires a separate owner-managed procedure because the published Admin API has no media deletion operation.

Phase 3 files: `src/components/admin/AdminDashboardClient.tsx`, `AdminResourceManager.tsx`, `MediaManagement.tsx`, `ReadyMediaPicker.tsx`, `GalleryEditor.tsx`, `ProductManagement.tsx`; `src/lib/admin-media.ts`, `gallery.ts`, `admin-integrations.test.ts`, `product-management.integration.test.mjs`; and this document.

## LAP-56 Phase 4 — offers, homepage banners and services (2026-12-27)

Production returned HTTP 200 for `/api/version`, `/openapi.json`, `/postman-collection.json` and Swagger `/docs`. The version endpoint identified `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. OpenAPI 3.1.0, API version 1.0.0, and Postman document the following nine operations. Each list uses `page` and `limit`. Writes require the allowed Admin origin and Better Auth cookie. Each PATCH sends the record ID, the loaded `expectedUpdatedAt` and changed fields. POST returns 201 and PATCH returns 200 with the corresponding Admin item in `data.item`.

| Resource and methods | Confirmed behavior |
| --- | --- |
| `GET/POST/PATCH /api/admin/offers` | Search by `q`, filter by `state`. The UI displays the returned state and server snapshot `asOf`, with UTC shown for the schedule. Creation uses an existing product ID, integer USD cents and explicitly zoned dates. New offers default to disabled. PATCH can toggle `isEnabled`; the product association is immutable. The server checks the product base price, variant eligibility and overlapping enabled windows. |
| `GET/POST/PATCH /api/admin/banners` | Filter by `kind` and `active`. Both HERO and PROMO support bilingual titles, subtitles and destination labels, a documented internal destination, ordering and visibility. Creation uses a READY selection from `GET /api/admin/media`. Metadata edits omit media, preserving the image. Archiving sets `isActive: false`. The server counts inactive records toward the five HERO and two PROMO limits. |
| `GET/POST/PATCH /api/admin/services` | Search by `q`, filter by `active`. Bilingual content, ordered highlights and workflow steps, featured state, ordering and visibility are editable. Each content array supports up to 20 items. Descriptions can be empty on highlights and are required on workflow steps. Gallery updates use up to five ordered owned IDs or READY media IDs and nullable bilingual alt text. Unchanged content and galleries are omitted. Archiving sets `isActive: false`. |

The offer editor rejects invalid calendar dates, including rollover dates, and compares zoned instants. Clearing an existing sort order reports validation. Save errors distinguish field validation, access/origin denial, offer restrictions, banner capacity and conflicts. A malformed save receipt or a receipt for another record retains the draft and blocks resubmission. Closing that draft reloads the list. Service content with unrecognized row properties is protected from lossy replacement. The published lifecycle for these resources has no DELETE.

Phase 4 verification passed TypeScript, ESLint, all 138 isolated tests, a 17-test focused run, an isolated production build and `git diff --check`. The workspace `next-env.d.ts` retained its SHA-256. The build reported a temporary-copy lockfile warning and Git reported line-ending warnings.

### Bounded owner acceptance (pending)

Public `GET /api/content?section=offers`, `section=homepage` and `section=services` returned 200. Each protected list returned 401 `ADMIN_AUTH_REQUIRED` with no session. The following candidates come from those public reads. In the authorized acceptance environment, locate the same fixture on its protected list, confirm owner approval and capture its original fields and version. If it is missing, skip the test. Do not provision a duplicate.

| Proposed record | One reversible PATCH | Expected result and protected readback |
| --- | --- | --- |
| Temporary test offer `68bb34b3-c8cc-4e72-8104-2972ef7e9300` | `PATCH /api/admin/offers` with a temporary English description, ID and current version. Keep price, enabled state and window untouched. | 200, same ID and submitted description. Locate it using `GET /api/admin/offers`; check price, product ID, window and the state supplied for the new `asOf`. |
| Temporary HERO banner `bea8fd31-d033-43c7-ba76-dd2b30d5d98d` | `PATCH /api/admin/banners` with a temporary English subtitle, ID and current version. | 200. Use `GET /api/admin/banners?kind=HERO` to verify the subtitle, unchanged `imagePublicId`, destination, order and visibility. |
| Service `cooling-solutions`, ID `18d20e93-ccbd-4bb5-b317-29beca90e8ff` | On the owner-approved test copy, `PATCH /api/admin/services` with a temporary short English description, ID and current version. | 200. Use `GET /api/admin/services?q=cooling-solutions` to verify the description and compare ordered highlights, workflow, image IDs, alt text and visibility with the baseline. |

Restore each original field (including null) with one PATCH using the version from its confirmed edit, then read back once to confirm restoration. Stop on concurrent changes or an uncertain receipt and reconcile through a protected GET before any further write. This plan needs at most two successful PATCHes per module. Creation, overlap/limit rejection and gallery attachment are covered locally without creating more pre-launch records.

## LAP-55 Phase 5 — store settings and customer requests (2026-12-27)

Production `GET /api/version` returned `f42833ec64588a6a5d147d881fd910feaaf71123` from `VERCEL_GIT_COMMIT_SHA`. The configured client used the production default. OpenAPI 3.1.0 (API 1.0.0), Postman and Swagger returned 200. OpenAPI and Postman list the same five Phase 5 operations. Protected reads require an approved Better Auth session. Both PATCH operations require the allowed Admin origin, record ID, `expectedUpdatedAt` and at least one editable field.

| Endpoint | Deployed contract and local behavior |
| --- | --- |
| `GET /api/admin/settings` | Reads and validates the singleton `data.item` as `AdminSettings`. A missing record (404) and duplicate singleton records (409 on GET) have distinct feedback and retry. |
| `PATCH /api/admin/settings` | `AdminSettingsUpdate` supports `storeNameAr/En`, `storeDescriptionAr/En`, `phone`, `whatsapp`, `email`, `addressAr/En`, `facebook`, `instagram` and integer `usdToSypRate` (1–2147483647). Nullable fields support explicit clearing. Location is represented by bilingual addresses. The release exposes no map URL or coordinates. A valid full 200 receipt for the same record becomes the new baseline, including its version. A stale or unconfirmed write keeps the draft and offers an explicit discard-and-reload. Descriptions and addresses retain line breaks. |
| `GET /api/admin/customer-requests` | Validates `AdminCustomerRequestList`, its pagination and each nested historical snapshot. Supports `q` (120 characters), `status`, `page` (1–10000) and `limit` (1–50). The UI retains server order and recovers the last available page after results shrink. Statuses are NEW, CONTACTED, IN_PROGRESS, COMPLETED and CANCELLED. No sort parameter is published. |
| `PATCH /api/admin/customer-requests` | Explicit save sends changed `status` and/or nullable `adminNotes` (maximum 2000 characters). Only a complete matching `AdminCustomerRequest` receipt confirms success and triggers a list refresh. Errors preserve the draft. The server handles validation and conflicts; no transition graph is published. Product name, SKU, optional variant and currency snapshots come from the inquiry DTO. The decimal-string SYP amount retains integer precision. |

## LAP-58 Phase 5 — dashboard analytics

`GET /api/admin/analytics` supplies the complete `AdminAnalytics` snapshot in `data`. The overview shows total/active products, total requests and all five status counts, active offers, active services, and the zoned `asOf` timestamp. Active products and services use `isActive`. Offers use the enabled schedule including the start and excluding the end, independent of product visibility and discount validity. Zero counts render in both languages. A missing metric or invalid timestamp reaches the error/retry UI. A slower retry cannot replace a newer snapshot.

### Remaining Phase 5 acceptance

Local verification passed TypeScript, ESLint, 146 isolated tests (including eight new tests), a separate 23-test focused run, and an isolated production build. The workspace `next-env.d.ts` retained its original SHA-256. The build reported the expected temporary-copy lockfile warning.

- **Authenticated reads.** In the authorized Admin session read the singleton settings, the filtered request list (`status=CANCELLED`) and analytics. Compare the rendered values to the corresponding response, using the two owner-reported synthetic requests only for readback of their retained snapshots. No credentials or customer details need to be recorded. Anonymous GETs on all three endpoints returned 401 `ADMIN_AUTH_REQUIRED`; that establishes the authentication boundary only.
- **Interactive checks.** Inspect the same screens in Arabic and English, on desktop and mobile. Check keyboard labels, ordering, the status filter, historical amounts, multiline settings and the analytics timestamp. A temporary unsaved settings description may be discarded locally. Leave the retained inquiries untouched.
- **Write acceptance.** The Backend owner already confirmed request status and note writes. No repeat mutation, new inquiry or customer contact is needed. Settings serialization, double-submit protection, conflict recovery and server-authoritative save responses are covered by isolated tests. Any future end-to-end settings write requires explicit owner authorization and a suitable test environment. No change to commercial rates, prices or contact details is needed for this acceptance.

## Remaining verification and owner actions

- Safe reads on 2026-12-27: `GET /api/products/pixel-prelaunch-demo-family-{a,b,c}` returned each matching slug with its enabled axis, three ordered public choices, independent integer-cent prices, stock states and image URLs. All three had empty attribute lists. The first catalog page contained five products with populated attributes, including `rog-strix-g16` and `redragon-k617`.
- Without a dedicated Admin session, `GET /api/admin/products?limit=1`, `/api/admin/attributes?limit=1` and `/api/admin/media?limit=1` each returned 401 `ADMIN_AUTH_REQUIRED`. Complete protected reads of populated products, canonical pairs, and READY media using an authorized session. Public image URLs alone do not establish managed-media status.
- The owner approved variant publication. Public reads establish visibility of existing families. A server-side publication gate or offer conflict can still reject a PATCH. Complete write acceptance on authorized staging for publication, image changes, attribute replacement and conflicts. No production writes, uploads, database access or personal browser profile were used.
- Verify the Admin origin, Better Auth allowlist, Cloudinary configuration and ManagedMedia migration in the target environment. The code handles permission/configuration failures, but these environment settings were not proven by a protected browser session.
- PENDING media uploads require manual reconciliation; the documented API does not provide a reconciliation or asset-deletion operation.
- Category, banner, product and service attachment controls share the paginated READY-media picker; the backend validates readiness and ownership.
- Legacy service highlights/workflow data that does not match the documented bilingual array shape remains uneditable and is omitted from unrelated updates rather than replaced.
- Run authenticated browser QA for Arabic/English, keyboard focus, file upload, category/tag associations, all forms, and conflict handling against an authorized non-production environment. Actual production mutations and uploads were not tested.

## Verification through Phase 3

- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm test`: 130 passed, 0 failed. The separately run Phase 3 upload, gallery and attachment regression subset passed 20/20. Tests use isolated API responses and do not mutate production.
- `npm run build`: passed in an isolated copy to protect the existing `next-env.d.ts`; Next.js reported multiple lockfiles because of that temporary copy.
- `git diff --check`: passed, with Git line-ending warnings.

## Phase 1 changes on 2026-12-27

- `src/lib/backend-version.ts`, `variant-create-contract.ts` and `src/components/admin/RequestManagement.tsx` cover deployment compatibility.
- `src/lib/product-editor.ts`, `product-localization.ts`, `src/components/admin/ProductManagement.tsx` and `ProductAttributesEditor.tsx` cover guarded saves, explicit publication, stable variants/images, and canonical or text-based attribute edits.
- Regression tests changed in `src/lib/backend-version.test.ts`, `variant-create-contract.test.ts`, `product-editor.test.ts`, `product-attributes.test.ts`, `attribute-references.integration.test.mjs` and `product-management.integration.test.mjs`.
- Documentation changed in `README.md` and `ADMIN_WRAP_UP.md`.

## Earlier MVP integration files

- `ADMIN_WRAP_UP.md`, `README.md`, `package.json`.
- `src/components/admin/AdminDashboardClient.tsx`, `AdminResourceManager.tsx`, `AdminSettingsView.tsx`, `DashboardOverview.tsx`, `GalleryEditor.tsx`, `MediaManagement.tsx`, `ProductAttributesEditor.tsx`, `ProductManagement.tsx`, `ProductTagPicker.tsx`, `SafeImage.tsx`, `ServiceContentEditor.tsx`.
- `src/lib/admin-integrations.test.ts`, `admin-media.ts`, `admin-resources.ts`, `admin-settings.ts`, `backend-version.test.ts`, `backend-version.ts`, `dashboard-overview.test.ts`, `dashboard-overview.ts`, `gallery.ts`, `product-editor.test.ts`, `product-editor.ts`, `product-localization.ts`, `product-management.integration.test.mjs`, `service-content.ts`.
- `src/types/api.ts`.

Other modified and untracked files visible in Git status predated this integration and were preserved.

## Local UX acceptance · 2026-12-29

Tested the working tree on `main` based on `64ca3fa`. Login confirms the cookie-backed Better Auth session once and hands its user ID to the shared layout in memory. Cold navigation still checks the session before mounting protected content. Errors, expiration, logout and safe return routes remain covered.

Use-case tag screens resolve linked products across the protected product pages and compare the results with the taxonomy count. The API has no product filter by tag. Each screen shares one paginated read across its rows. Links show localized names and SKUs, with the source tag route and query retained on return. Offer selection, media previews and category selections also use human-readable labels. IDs remain in routes and versioned write payloads.

In the isolated localhost browser, signing in returned to the requested tag list. Opening the Gaming & Esports tag, pressing Enter on the HyperX Cloud III link and returning from product `PXL-AUD-001` opened the same tag editor. Desktop (1366 × 850) and mobile (390 × 844) checks found no horizontal page overflow on the sampled screens. An offer starting at `2027-01-25T00:00:00.000Z` displayed 03:00 in Arabic and English and opened at 03:00 in its editor. The final browser check produced no new console warnings or errors. Browser checks used authenticated reads. Schedule edits and ID-based write payloads were tested with isolated fixtures.

All 176 tests passed. TypeScript, ESLint, the 30-route production build and the dependency audit passed (zero reported vulnerabilities). The original bytes of `next-env.d.ts` were preserved.

Files for this local batch:

- Entry points and shared UI: `src/app/layout.tsx`, `src/app/login/page.tsx`, `src/app/globals.css`, `src/providers/login-transition.tsx`, `src/components/DashboardShell.tsx`, `src/components/EditorBack.tsx`.
- Under `src/components/admin/`: `CategoryRelationshipPicker.tsx`, `GalleryEditor.tsx`, `ProductAttributesEditor.tsx`, `ProductTagPicker.tsx`, `PublicBanners.tsx`, `PublicOffers.tsx`, `PublicServices.tsx`, `ReadyMediaPicker.tsx`, `RequestHistoryDetails.tsx`.
- Under `src/features/`: `media/MediaList.tsx`, `overview/DashboardOverview.tsx`, `products/ProductEditor.tsx`, `products/ProductList.tsx`, `products/ProductReferences.tsx`, `requests/RequestEditor.tsx`, `requests/RequestList.tsx`, `resources/ResourceEditor.tsx`, `resources/ResourceList.tsx`, `resources/presentation.ts`.
- Helpers: `src/hooks/use-category-names.ts`, `src/lib/admin-resources.ts`, `src/lib/admin-routing.ts`, `src/lib/login-session.ts`, `src/lib/media-label.ts`, `src/lib/syria-time.ts`.
- Verification and notes: `package.json`, `src/lib/admin-routing.test.ts`, `src/lib/product-management.integration.test.mjs`, `src/lib/syria-time.test.ts`, `ADMIN_WRAP_UP.md`.

## Product forms, navigation and pagination · 2026-12-29

Local working tree on `main` at `64ca3fa`. The deployed Backend reported `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`. OpenAPI 1.0.0 and the Postman create examples require an ASCII slug for products, categories, brands, use-case tags and services. Product creation omits the server-generated SKU. Each new draft has a stable UUID suffix for its slug. Existing records keep their published links when renamed. The Backend still requires both language names for categories, tags and services.

Localized product names identify rows, offer selections, tag links and historical request displays. Product names and pencil icons are native links. Clicking a non-interactive part of a row opens the same route. The source list URL survives the round trip. Management lists request ten items per page for products, categories, brands, tags, requests, offers, banners, services and media. Reference selectors retain independent pagination.

An authenticated local browser displayed ten of 27 products. Enter on a product name opened its editor and Back to list restored page two. Filtering by Used cleared the page parameter. Clicking a price cell in Arabic opened the corresponding product. The fixed header stayed at viewport coordinate zero while the document scrolled on a desktop product editor (1366 px), tablet service editor (768 px) and mobile settings editor (390 px). The sidebar or compact navigation stayed below it. The sampled pages showed zero horizontal document overflow and no console warnings or errors in the final browser run.

Verification passed with 181 tests, TypeScript, ESLint, a 30-route production build and zero npm audit findings. The original bytes of `next-env.d.ts` were restored after the build. Create and update payloads were checked with isolated fixtures.

Files changed in this batch:

- Shell and controls: `src/app/globals.css`, `src/components/DashboardShell.tsx`, `src/components/admin/CategoryRelationshipPicker.tsx`, `ProductTagPicker.tsx`, `ReadyMediaPicker.tsx` and `PublicOffers.tsx` in that components directory.
- Under `src/features/`: `products/ProductEditor.tsx`, `products/ProductList.tsx`, `products/ProductReferences.tsx`, `resources/ResourceEditor.tsx`, `resources/ResourceList.tsx`, `resources/presentation.ts`, `requests/RequestEditor.tsx`, `requests/RequestList.tsx`, `media/MediaList.tsx`.
- Data and pagination: `src/hooks/use-category-names.ts`, `src/lib/creation-slug.ts`, `src/lib/admin-resources.ts`, `src/lib/admin-media.ts`, `src/lib/product-editor.ts`, `src/lib/product-list.ts`, `src/lib/product-localization.ts`, `src/lib/request-history.ts`, `src/lib/pagination.ts`.
- Verification and notes: `src/lib/admin-integrations.test.ts`, `src/lib/product-editor.test.ts`, `src/lib/product-list.test.ts`, `src/lib/product-management.integration.test.mjs`, `src/lib/request-history.test.ts`, `ADMIN_WRAP_UP.md`.

### Full-height sidebar, seven-product pages and create/edit parity — 2026-12-29

Local working tree on `main` at `64ca3fa`. Reviewed the published OpenAPI 1.0.0 and Postman collection against Backend `9fd944caf246eb821b17c4eaea9adc3ad96c18fa` from `GET /api/version`.

- The shared desktop sidebar is flush with the fixed header and the logical start edge. Its height is the dynamic viewport height minus the measured header. The document scrolls naturally and only a menu taller than the available space scrolls inside the sidebar. Tablet and mobile retain the collapsible menu.
- Only `GET /api/admin/products` calls for the product list request `limit=7`. The visible range uses server pagination and the returned row count. The other management lists retain ten rows and reference pickers retain independent queries.
- Products share bilingual names/descriptions, category, brand and price across creation and editing. Slug and SKU stay off the form. A new variant value can now be marked inactive before its first save. Initial variants are submitted together as a hidden family in one POST, with their order, per-value availability and integer-cent prices, and without IDs or images.
- A simple product is created with one POST using server defaults. The editor explains when visibility, condition and stock can be set. The reviewed create DTO has no atomic fields for these choices, gallery, tags, merchandising, structured attributes or laptop specs. These are available on an existing product. No automatic follow-up PATCH is issued.
- Categories share parent, READY image, names and visibility. Brands share name and visibility. Tags share names, category relationships and visibility. Offers share text, price, scheduling and flags, with product binding only at creation. Banners share type, text, READY image, destination and visibility. Services share bilingual text, flags, highlights and workflow steps. The service gallery requires an existing service. Unchecked flags on offer, banner and service creation are sent explicitly.
- Product merchandising and all six resource forms omit manual record order on both create and edit. The Backend assigns initial record order. Unrelated edits omit it, including for records with nonzero order. Gallery cover/order, variant order, attribute order and association identities keep their existing serializers and controls.
- Authenticated local browser checks covered the products list and product, category, offer, banner and service create/edit pages, with Arabic and English layouts at 1366×850, 768×900 and 390×844. The product list showed 7, 7, 7 and 6 of 27. Next was disabled on page four and returning from the product editor restored that page. During desktop document scrolling, the sidebar spanned from the 76 px header to the 850 px viewport bottom. No horizontal document overflow was observed on the sampled forms. Form submissions were exercised only in isolated fixtures.
- Verification passed with 184 tests, TypeScript, ESLint, the 30-route production build, a clean dependency audit and whitespace checks. The pre-build bytes of `next-env.d.ts` were preserved. No production write, upload or deployment was performed.

Files touched by this batch: `src/app/globals.css`, `src/components/DashboardShell.tsx`, `src/features/products/ProductList.tsx`, `src/features/products/ProductEditor.tsx`, `src/lib/product-list.ts`, `src/lib/product-editor.ts`, `src/lib/product-localization.ts`, `src/lib/admin-resources.ts`, `src/lib/product-list.test.ts`, `src/lib/product-editor.test.ts`, `src/lib/admin-integrations.test.ts`, `src/lib/product-management.integration.test.mjs` and `ADMIN_WRAP_UP.md`.

### Product editor, specification picker and shared controls — 2026-12-29

Local acceptance on `main` at `64ca3fa` with the accumulated working tree. The published version endpoint returned `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`. The reviewed public OpenAPI 1.0.0 and Postman collection describe the product and attribute endpoints. A separate local Backend handoff file was unavailable.

- Product and resource lists, requests, media and nested pickers share a localized pagination control with mirrored chevrons. Product page size remains seven. Other management list sizes and URL parameters retain their existing behavior.
- A shared select uses Headless UI 2.2.10 for accessible short listboxes and searchable long lists. The anchored panels use the available viewport height and preserve stable option values. Native selects render before hydration. Filtering within a dropdown never sends a product mutation.
- Creation and editing share the basic information, product options and product specifications components. Optional English fields display the value returned by the Admin read. Untouched text is omitted, including when it equals Arabic fallback text. Deleting the displayed English name or description sends a versioned PATCH with null for that field. Availability and visibility remain independent.
- The specification picker reads `GET /api/admin/attributes?page=…&limit=50` on demand. Searches cover all returned pages, including nullable English labels. Existing pairs use IDs. Explicit text entry allows missing records to be created, subject to the Backend's duplicate and translation checks. The editor never writes standalone definition updates. Reordering or removing an association uses the versioned replacement list. Editing one of the four device fields sends only its changed key in `laptopSpecs`.
- Exact name aliases such as RAM and Memory group overlapping device and shared values in one row with separately accessible stored values. The Admin can clear either independently. There is no global reorder across storage types. Undocumented `extraSpecs` are omitted from writes.
- Create-time specification drafts stay in form memory when saving is blocked. `POST /api/admin/products` has no atomic specification inputs. A failed attempt with drafted attributes or device values sends zero mutations, including for a variant family. Refreshing or discarding the page can still discard a draft. Production write guards, gallery references and atomic hidden variant creation were retained.

Authenticated local browser evidence included product creation, editing an existing variant family, the category and brand pickers, offer product search, banner type and request status. An English category search for “Laptops” narrowed the list to three choices. Keyboard selection chose a real category. Enter opened the short banner list, Escape returned focus to its trigger, and Space, ArrowDown and Enter changed the request list filter to New. The Arabic mobile offer list stayed within the viewport and scrolled internally. Arabic draft specification text survived a language change. Desktop, tablet and mobile checks used 1366×850, 768×900 and 390×844. The sampled tablet and mobile layouts had no horizontal document overflow. The final browser tab recorded no console warnings or errors. One navigation from the offer screen timed out in automation. The banner check was completed in a fresh isolated tab. No live save or upload was used.

Final verification passed with **190 tests**, TypeScript, ESLint, all 30 application routes in the production build, zero npm audit findings and `git diff --check`. The original `next-env.d.ts` bytes were preserved.

**تسليم للـBackend**

> نحتاج دعم حفظ `attributeConfiguration` وحقول `laptopSpecs` ضمن معاملة `POST /api/admin/products` نفسها، للمنتج البسيط ولعائلة الخيارات المخفية. يرجى توثيق التحقق من القيم، وسياسة `createMissing`، وإرجاع الارتباطات بمعرّفاتها بعد الإنشاء. ونحتاج مخطط قراءة وكتابة إدارياً لـ`extraSpecs` يحدّد شكل القيم، وطريقة المسح، ودلالة الإغفال، وحماية التعارض مع البيانات القديمة. حتى نشر العقد، تبقى المواصفات المسوّدة محلياً خارج طلب الإنشاء.

Files touched in this batch:

- Shared controls and styles: `src/components/AdminSelect.tsx`, `src/components/PaginationControls.tsx`, `src/components/DashboardShell.tsx`, `src/app/globals.css`, `package.json`, `package-lock.json`.
- Pickers and gallery: `src/components/admin/ProductAttributesEditor.tsx`, `src/components/admin/CategoryRelationshipPicker.tsx`, `src/components/admin/ProductTagPicker.tsx`, `src/components/admin/ReadyMediaPicker.tsx`, `src/components/admin/GalleryEditor.tsx`.
- Screens: `src/features/products/ProductEditor.tsx`, `src/features/products/ProductList.tsx`, `src/features/resources/ResourceEditor.tsx`, `src/features/resources/ResourceList.tsx`, `src/features/resources/presentation.ts`, `src/features/requests/RequestEditor.tsx`, `src/features/requests/RequestList.tsx`, `src/features/media/MediaList.tsx`, `src/features/media/MediaUpload.tsx`, `src/features/settings/Settings.tsx`.
- Product data and tests: `src/lib/product-specifications.ts`, `src/lib/product-editor.ts`, `src/lib/product-localization.ts`, `src/lib/attribute-references.test.ts`, `src/lib/attribute-references.integration.test.mjs`, `src/lib/product-attributes.test.ts`, `src/lib/product-editor.test.ts`, `src/lib/product-localization.test.ts`, `src/lib/product-management.integration.test.mjs` and `ADMIN_WRAP_UP.md`.

## Gallery editing, inline upload and pagination · 2026-12-30

Local `main` baseline `e13e5da`. The published version endpoint reported `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`. The deployed OpenAPI and Postman collection were retrieved before implementation.

- The product and service editors share a compact gallery with bilingual alt text and ordered association IDs. The first product image carries the main-image label. Moving it changes the cover in the same versioned gallery replacement. The corner X detaches one association on save. A variant-linked product image must be released by its variant before it can be detached.
- On existing records, Add images validates the whole selection, then uploads one file at a time using authenticated multipart `POST /api/admin/media` with `Idempotency-Key`. The documented 201/200 receipt has no status. A paged protected `GET /api/admin/media` verifies the identity, metadata, usable URL and READY state before adding to the draft. Partial progress survives a failure. An ambiguous upload retains its key. A confirmed receipt can retry verification without uploading again. Pending and key-conflict results stop the batch. Product or service Save sends the versioned gallery PATCH; leaving without saving can leave successfully uploaded assets unattached.
- The product and service create schemas still lack `galleryConfiguration`, including atomic variant-product creation. Their shared gallery explains how to add images after creation. Content-based media deduplication and create/edit parity remain the two existing Backend decisions. No new Backend blocker was identified. The client still owns the decision about visible media navigation. Both media routes and the sidebar entry are present.
- Main management pages request seven records. Nested product, category relationship, tag, attribute and media pickers request five. The offer product picker searches the protected products API on demand and retains the selection across pages. The specification directory accepts only page and limit. Search reuses visited pages and stops when there are enough matches to show the requested page and enable Next, or when the directory ends. Paginated controls hide on a single page and mirror direction in Arabic. Shared ordering buttons cover both galleries, variants, structured attributes, service highlights and workflow steps.
- Authenticated read-only local browser checks covered product creation, existing Family A editing, gallery thumbnail and main-image presentation, protected detach, media-picker pagination, offer product pagination and search, and the standalone upload form. Desktop was 1366×850 (112px thumbnail), tablet was 768×900, and mobile was 390×844 (96px thumbnail). The sampled RTL layouts had no horizontal page overflow. Keyboard pagination reached the second page in the nested selectors. One sidebar navigation timed out in automation; opening `/media/upload` directly succeeded. No console warnings or errors were observed in the sampled product/offer tab. Browser Network response codes were not captured. Multipart uploads, error paths and versioned persistence were exercised with isolated fixtures only.
- Verification: all 197 tests passed (190 at baseline). TypeScript and ESLint passed. The production build retained all 30 application routes. `next-env.d.ts` was preserved. `git diff --check` passed. `npm audit` returned one moderate advisory for the pre-existing development dependency `minimatch@11.0.12` under `@typescript-eslint/typescript-estree`, GHSA-p9q2-3w37-w9wr (affected 11.x before 11.0.25). Zero high or critical findings. Dependency manifests and lockfile are unchanged.

### Files changed in this batch

- `ADMIN_WRAP_UP.md`
- `src/app/globals.css`
- `src/components/OrderControls.tsx`
- `src/components/PaginationControls.tsx`
- `src/components/admin/CategoryRelationshipPicker.tsx`
- `src/components/admin/GalleryEditor.tsx`
- `src/components/admin/ProductAttributesEditor.tsx`
- `src/components/admin/ProductTagPicker.tsx`
- `src/components/admin/ReadyMediaPicker.tsx`
- `src/components/admin/ServiceContentEditor.tsx`
- `src/features/media/MediaUpload.tsx`
- `src/features/media/copy.ts`
- `src/features/products/ProductEditor.tsx`
- `src/features/products/ProductPicker.tsx`
- `src/features/resources/ResourceEditor.tsx`
- `src/lib/admin-integrations.test.ts`
- `src/lib/attribute-references.integration.test.mjs`
- `src/lib/attribute-references.test.ts`
- `src/lib/attribute-references.ts`
- `src/lib/gallery-upload.ts`
- `src/lib/gallery.ts`
- `src/lib/media-upload-message.ts`
- `src/lib/pagination.ts`
- `src/lib/product-editor.test.ts`
- `src/lib/product-editor.ts`
- `src/lib/product-list.ts`
- `src/lib/product-localization.ts`
- `src/lib/product-management.integration.test.mjs`
- `src/lib/product-specifications.ts`
- `src/lib/request-history.test.ts`

## Category-aware Product Uses · 2026-12-30

Local work on `main` at `e13e5da`, on top of the uncommitted gallery changes. The version endpoint, OpenAPI and Postman collection each returned HTTP 200. The deployed Backend SHA was `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`, OpenAPI info version `1.0.0`.

- The protected `GET /api/admin/taxonomy/use-case-tags` list contains `id`, `nameAr`, `nameEn`, `categoryIds` and `isActive`. It accepts page, limit, q and active. The picker reads five rows at a time and reuses visited pages when searching either language. It offers active uses whose category IDs directly include the selected category. The published contract documents no category inheritance or default applicability for an empty category set.
- Both product routes show Suitable Uses / الاستخدامات المناسبة. Creation previews eligible choices after a category is selected. The deployed simple and variant product POST schemas omit `useCaseTagIds`. The corresponding Backend work is already tracked in [LAP-115](https://linear.app/lap-store/issue/LAP-115). Acceptance for that issue includes atomic product creation with the selected, validated use IDs in the initial request.
- Editing hydrates the full selected list from `AdminProduct.useCaseTags`. Switching category resets search and pagination and retains selections by ID. Unavailable selections remain named and individually removable. Unrelated saves omit associations even for legacy products. A category or association change that retains selections checks fresh taxonomy before the versioned PATCH. Explicit removal of all uses sends an empty list. Unverified or incompatible selections block the affected save and preserve the draft.
- The sidebar and taxonomy routes use Product Uses / استخدامات المنتجات. Management rows resolve associated category names, and linked product names still navigate to their editors.
- Local authenticated browser QA covered product create and edit plus the use list, create and edit routes. The keyboard category preview offered Gaming & Esports and Office & Ergonomic. Changing the Redragon K617 draft to the accessories/chargers/cables category retained Gaming as incompatible and offered Office and Everyday. The warning and selection list were checked in both languages. Enter opened the picker. No product or taxonomy record was saved. Isolated tests covered explicit removal, preservation on unrelated edits, inactive/parent-only/unassigned records, later-page search, failed reads, create-time restrictions and exact PATCH IDs.
- Verification: 199/199 tests, TypeScript, ESLint, production build (30 application routes), and whitespace checks. The existing npm audit finding remains one moderate development dependency advisory for `minimatch@11.0.12` (GHSA-p9q2-3w37-w9wr). No package changes.

Files changed for this task: `src/components/DashboardShell.tsx`, `src/components/EditorBack.tsx`, `src/components/admin/ProductTagPicker.tsx`, `src/features/products/ProductEditor.tsx`, `src/features/resources/ResourceEditor.tsx`, `src/features/resources/ResourceList.tsx`, `src/features/resources/presentation.ts`, `src/lib/product-uses.ts` (new), `src/lib/product-editor.ts`, `src/lib/product-localization.ts`, `src/lib/product-editor.test.ts`, `src/lib/product-management.integration.test.mjs`, and `ADMIN_WRAP_UP.md`.

## Final product editor UX · 2026-12-30

Local work on `main` at `9147374`. The working tree was clean at the start. OpenAPI 1.0.0, Postman, the deployed version and public Family A detail returned HTTP 200. Backend SHA: `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`.

- Suitable Uses displays up to seven directly applicable active uses as checkboxes. Eight or more enable bilingual search and five-item result pages. Determining the layout counts applicable uses before applying search. Source pages are cached and fetched until the layout, current choices and selected records can be resolved. Existing incompatible selections remain available for explicit review. Product selection in offers and specification lookup also use compact search fields.
- The [release's variant selector](https://github.com/pixelstoresy2002-netizen/pixel-store-api/blob/9fd944caf246eb821b17c4eaea9adc3ad96c18fa/src/lib/product-variants.ts) filters active values, orders by sortOrder then ID, and selects the first IN_STOCK or ON_REQUEST value. An all-unavailable or disabled family has no effective default. Representative price is a separate calculation. Admin resolves the same default in the ordered draft, promotes its dedicated, owned association, and shows the main-image badge immediately. While pinned, the first position is reserved and secondary images remain reorderable. Clearing the override restores the manual order in the current draft. The same projected order drives the versioned PATCH, preserving IDs, alt text, variant pricing and stock.
- Removing an image lists every referring option and focuses its image picker on request. The [Backend transaction](https://github.com/pixelstoresy2002-netizen/pixel-store-api/blob/9fd944caf246eb821b17c4eaea9adc3ad96c18fa/src/lib/data/admin-product-mutation-core.ts) supports reordering retained gallery rows together with variant updates. Its prepareGallery checks stored variant references before variant writes. A formerly referenced persisted image therefore requires the owner to save the reference change and reopen before detaching. No compensating request or asset deletion. Option labels are “Option image” and “Use main image”. The shared counter tracks total gallery usage and validates the whole batch against remaining capacity.
- Public evidence from [Family A](https://www.pixelstoreonline.com/products/pixel-prelaunch-demo-family-a): `variantSelection.defaultSelectionId` is option أ. The Admin read showed a dedicated image for أ and fallback for ب and ج. The public DTO supplies the resolved image URL; it does not expose a separate per-option association ID. Both gallery URLs returned 200, 119989 bytes and identical SHA-256 `fdf380b8ea67fcbdd53bccfddf184a6a2bcbf7c4fa0e783ae85084526da55f29`.

| Option | Public variant ID | USD cents / availability | Observed storefront image |
| --- | --- | --- | --- |
| أ | `5c45e4ec-b1c2-403f-929d-beade6379021` | 2000 / IN_STOCK | `c4f70dba-443c-43e4-9aad-db1ed4a63b67.png` |
| ب | `42eb8707-9763-4bd1-991b-c3659c592e6d` | 2500 / ON_REQUEST | `b3e183ef-ccd0-4cae-b7be-e8a49a96c133.png` |
| ج | `c1834bf9-2ed3-4f6d-a527-2bb3b7dfdd51` | 3000 / OUT_OF_STOCK | Same fallback as ب |

The live storefront changed selected option, price and image source as expected. The files are byte-identical. The local Customer checkout at `c492cda` reads the selected variant image and resets the gallery index on selection. No Customer change or handoff is needed for this sample.

Authenticated localhost QA used an unsaved Family A draft. Observed two images, automatic cover promotion, the referenced-image message, keyboard focus on option أ, the manual fallback, and a safe draft detach reducing the counter to 1/5. Three suitable uses appeared inline. An isolated Arabic browser fixture with eight uses retained the eighth selection after keyboard pagination and bilingual search, with the production stylesheet measuring 320px at desktop width. Fixture writes verified exact PATCH contents, conflict retention and reopening. No live writes or uploads were performed.

All 203 tests passed, including the 199-test baseline with updated UX expectations. TypeScript, ESLint, production build (30 application routes) and whitespace checks passed. The existing moderate development-dependency audit advisory for `minimatch@11.0.12` remains (GHSA-p9q2-3w37-w9wr); no high or critical findings. Create-time gallery/variant-image parity remains under LAP-115. The standalone media routes and the pending deduplication decision are unchanged.

Files: `src/components/OrderControls.tsx`, `src/components/admin/GalleryEditor.tsx`, `src/components/admin/ProductAttributesEditor.tsx`, `src/components/admin/ProductTagPicker.tsx`, `src/features/products/ProductEditor.tsx`, `src/features/products/ProductPicker.tsx`, `src/features/products/fields.tsx`, `src/lib/product-editor.ts`, `src/lib/product-uses.ts`, `src/lib/admin-integrations.test.ts`, `src/lib/product-editor.test.ts`, `src/lib/product-management.integration.test.mjs`, `ADMIN_WRAP_UP.md`.

### Product gallery and option-image acceptance — 2026-12-30

Local worktree on `main` at `9147374`. Both product routes now share the draft gallery with every option selector. File selection previews locally while upload and protected READY verification run. A new row has a local key distinct from the media ID. Only a persisted product-image association can supply a variant's wire `imageId`.

Choosing an image for the effective default moves it to the front. Moving another image to the front updates only that default's dedicated reference. A default using fallback keeps fallback. Arrow buttons follow position boundaries. Removal gives a bilingual tooltip on focus, hover or tap. A reference on the saved product must be cleared and refreshed before detachment.

The deployed Backend reported `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`. OpenAPI 1.0.0 and the matching Postman product operations support a versioned PATCH with an ordered gallery of up to five owned IDs or READY media IDs, bilingual alt text, and variant references to existing ProductImage IDs. There is no request-scoped reference for newly generated associations. Product POST omits gallery configuration and initial variant image references. Unsupported submissions retain the local draft and send zero product writes. Supported changes use one PATCH. [API version](https://api.pixelstoreonline.com/api/version) · [OpenAPI](https://api.pixelstoreonline.com/openapi.json) · [Postman](https://api.pixelstoreonline.com/postman-collection.json)

Backend handoff for the existing issues: resolve a new gallery entry and its variant references within a single transaction, validate READY status, ownership and resulting references, keep optimistic concurrency on PATCH, and return authoritative ordered gallery and variant IDs with the new version. Include the same reference mechanism in atomic create. Invalid references must roll back the entire operation. [LAP-68](https://linear.app/lap-store/issue/LAP-68) · [LAP-115](https://linear.app/lap-store/issue/LAP-115)

Isolated localhost browser, authenticated reads only: Family A opened with three images. Selecting a READY asset from the library produced a fourth choice in the English editor. Assigning it to the default promoted it to first and protected it from removal. Moving the previous cover back to first released the new image. On the create route, a library selection survived switching to Arabic, could be assigned to the new option and exposed the Arabic removal reason. The current public Family A DTO returned three distinct resolved option URLs, with the default URL equal to the primary image. The earlier two-file comparison above describes the older snapshot.

Isolated fixtures exercised the local preview, a single media POST, READY selection in both option selectors, failed submission retaining the draft, and a supported single PATCH with mixed gallery entries, existing variant IDs and edited product fields. All 207 tests, TypeScript, ESLint and production build passed, with 30 application routes. The audit reported one moderate transitive development finding for minimatch and zero high or critical findings. No product mutation or media upload was sent to production.

### Admin form sizing and customer request cards — 2026-12-30

Local acceptance on `main` at `9147374` plus the accumulated working tree. Ordinary fields, selects and main actions share a 40 px minimum height, with a 44 px target for coarse pointers. Multiline fields retain their row count. Product and resource filters have bounded widths. The request list uses a wider search field, a compact status selector and a conditional clear action. Returning from the management link restores the filtered list URL.

`CustomerRequestCard` groups the product, documented status and Damascus timestamp above the stored contact fields and customer note. Its footer uses the original request snapshot and one navigation link. Phone numbers and financial expressions are directionally isolated. Tests include a large integer SYP snapshot, a stored do-not-contact name and a separate customer note. No test flag is inferred, and internal notes stay out of the list.

| Isolated localhost browser check | Observed result |
| --- | --- |
| Requests in Arabic and English, 1440 and 768 px | Search measured 352 × 40 px and status 192 × 40 px. Financial values occupied three columns. |
| Requests in Arabic and English, 390 px | Controls stacked at the available width. The metrics used one column. Document and card measurements showed no horizontal overflow. |
| Navigation and keyboard | Applied the cancelled status, opened the management route and returned to the same filtered URL. Clearing restored the default list, hid the action and returned focus to search. Tabbing to status showed a 3 px outline. |
| Product and service create forms, both directions and all three widths | Ordinary fields and main actions measured 40 px high. The product description measured 73 px. No horizontal overflow, broken images, console errors or hydration warnings were observed on the inspected screens. |

The baseline run passed 207 tests. The suite now includes request navigation/filter round-trips, bilingual card snapshots and shared sizing/accessibility coverage. Request PATCH tests still verify the version token, note/status payload and draft retention. Checks use fixtures for writes; browser navigation used authenticated reads only. The two cancelled requests were untouched. The moderate transitive development advisory for `minimatch` remains under `@typescript-eslint/typescript-estree`. [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr)

Final verification passed 210 of 210 tests, TypeScript, ESLint, the production build with all 30 application routes, and the whitespace check. The build preserved `next-env.d.ts`. The audit reported one moderate finding and zero high or critical findings.

### Targeted minimatch security update — 2026-12-30

On local `main` at `9147374`, the pre-update audit reported one moderate finding. The installed path was `eslint-config-next@16.4.5 → typescript-eslint@8.75.0 → @typescript-eslint/typescript-estree@8.75.0 → minimatch@11.0.12`. The production-only dependency tree contained no minimatch. The reviewed advisory affects versions from 11.0.0 up to but excluding 11.0.25. [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr)

The parent's existing `^11.0.1` range accepted npm's patched resolution. The lockfile changed just three development entries, including their registry URLs and integrity hashes:

| Package | Before | After |
| --- | --- | --- |
| minimatch under typescript-estree | 11.0.12 | 11.0.31 |
| brace-expansion under typescript-estree | 5.1.4 | 5.1.6 |
| @isaacs/nonrecursive-glob-match | 1.1.0 | 1.1.14 |

The last two entries satisfy minimatch's revised ranges, `^5.1.6` and `^1.1.14`. Other lint consumers retain minimatch 3.1.5, outside the advisory range. The resolution required no manifest, parent or override changes.

An isolated clean `npm ci` using the reviewed manifests succeeded. Both the clean installation and the working installation passed `npm ls --all` and resolved only minimatch 11.0.31 and 3.1.5. Full and production-only audits each reported zero vulnerabilities. npm also printed a separate lifecycle warning for the existing ESLint 9.39.5 release.

The full suite passed 210/210 before and after the update, including authentication and localhost proxy coverage. TypeScript, ESLint, production build and whitespace checks passed. The production manifests contained 30 application routes, zero rewrites and `PIXEL_CLIENT_LOOPBACK=0`. Better Auth 1.7.16, Next.js 16.4.5 and React/React DOM 19.3.1 retained their accepted versions. Application source and `next-env.d.ts` were preserved.

## Product specifications in the shared editor — 2026-12-30

Both product routes now list the current product’s specifications and offer one inline bilingual entry form. Add/apply, cancel, removal and ordering operate on the local draft. An open row must be applied or cancelled before saving. The optional single-axis product options section uses the same description for every category.

Verified the deployed Backend SHA `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`, published OpenAPI 1.0.0, Postman collection and the matching mutation implementation and handoff. Existing pairs retain their canonical IDs. Changed text follows the Backend’s Arabic identity rules. For translated text the Admin checks the protected paginated `GET /api/admin/attributes` before a write, uses verified IDs for a match, and retains the draft on conflicting translations or ambiguous results. New text uses the supported `createMissing` path. The response for newly submitted translated text is checked for a concurrent canonical creation. Product PATCH preserves association IDs and ordering with `expectedUpdatedAt`; unrelated edits omit attribute, variant and laptop changes. Legacy `extraSpecs` stays opaque.

The category DTO exposes hierarchy and editable names/slugs. It supplies no authoritative laptop capability or inheritance rule. The form exposes existing product-owned laptop values and keeps them visible for review when changing categories. Empty dedicated controls stay hidden; structured rows can be entered on any category. Overlapping saved values are grouped while remaining independently stored. Added the category capability evidence to [LAP-91](https://linear.app/lap-store/issue/LAP-91/be-flexible-filterable-product-attributes-and-technical-specifications#comment-167132c8). [LAP-115](https://linear.app/lap-store/issue/LAP-115) tracks atomic creation with specifications. The create route retains the whole draft and blocks the unsupported submission before POST.

Authenticated localhost browser acceptance used drafts and protected reads only. The Anker 100W charger showed its Max Output association and bilingual edit fields. ASUS ROG Strix G16 showed Graphics plus four populated laptop fields. Changing its draft category to Accessories, Chargers & Cables retained Graphics and the saved laptop values. On the create route a custom cable length retained both languages through an interface-language switch and category changes. The inline form displayed two columns at 1440 and 768 px, one at 390 px, with no section or document horizontal overflow in RTL or LTR. Isolated fixtures verified PATCH payloads, conflict handling and authoritative responses.

Verification on local main at 9147374 with accumulated changes: baseline 210/210, final 217/217. TypeScript, ESLint and the production build passed with all 30 application routes. npm audit reported zero vulnerabilities. The build preserved the original next-env.d.ts contents. git diff --check passed.

## Shared page headers and request editor — 2026-12-30

Product, taxonomy, offer, banner, service, request, settings and media editors use the shared page header with a localized, keyboard-accessible directional back link. The dashboards and lists reuse the title style. Links use the existing validated list destination, including paging, sorting, filters and supported product-use context. Standalone editor routes retain their canonical fallback. Shared footer actions preserve each form’s pending, conflict, discard and submission behavior.

The request editor and list share product identity, saved status and the creation timestamp in Asia/Damascus. Customer name and phone have individual labels and bidirectional isolation. Optional customer message (`note`) is read-only. The separate `adminNotes` draft remains editable even when the stored text is identical to the customer message. Save serializes only changed status/notes alongside the record ID and `expectedUpdatedAt`. Discard resets the draft or returns to a refreshed list after a stale/uncertain write. The historical USD, SYP and exchange-rate fields use the original request snapshots, including exact bigint formatting for the SYP string.

Search verified against published OpenAPI 1.0.0, Postman and deployed Backend `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`. [The protected query](https://github.com/pixelstoresy2002-netizen/pixel-store-api/blob/9fd944caf246eb821b17c4eaea9adc3ad96c18fa/src/lib/data/admin-request-queries.ts) uses case-insensitive substring matching across `customerName`, `customerPhone`, `productNameArSnapshot`, `productNameEnSnapshot` and `productSkuSnapshot`. It combines these alternatives with the status filter and uses the same predicate for the count and the paginated rows. [Input normalization](https://github.com/pixelstoresy2002-netizen/pixel-store-api/blob/9fd944caf246eb821b17c4eaea9adc3ad96c18fa/src/lib/admin-request-contract.ts) trims, collapses whitespace, limits the query to 120 characters and omits empty terms. The bilingual placeholder reflects these fields. The main list keeps seven items per page and resets to page one on criteria changes. No Backend search gap or Linear update.

Isolated localhost browser checks covered the request list/editor and the create/edit routes for products, services, categories and offers. All ten screens fit 1440, 768 and 390 px in both languages. The request footer stacked on mobile, the back arrow followed the UI direction, and Tab moved from Back to the status control. Verified local draft discard, filtered-list return, reload and browser Back/Forward. Browser diagnostics showed no console errors, hydration errors or failed-resource messages during these checks. No production customer fields were changed and no customer details were recorded as evidence.

Local verification on main at 9147374 with accumulated changes: baseline 217/217, final 219/219. TypeScript, ESLint, production build and git diff --check passed. The production manifest retained 30 application routes. npm audit reported zero vulnerabilities; next-env.d.ts retained its pre-build content.

## Product Organization, management cards and filters — 2026-12-30

The sidebar opens Product Organization (تنظيم المنتجات). Categories, Brands and Product Uses share one navigation control on their list, create and edit routes. The pathname identifies the current section on direct entry and refresh. Category cards resolve the saved parent, distinguish inactive or unavailable parents, and show Main category or Under with the localized parent name. The cards omit numeric ordering metadata and retain the order returned by the server.

Taxonomy, offer, banner and service cards use one named pencil link with a card-sized hit area. Linked products within a card retain their own destinations. Product rows and Settings share the pencil component. Request status management retains its specific action. Product, request and resource lists share the conditional Clear filters control. Reset returns to the first server page and preserves unrelated URL parameters. The media library has pagination only.

Authenticated localhost checks covered the three taxonomy lists and corresponding editors plus the product, offer, banner, service and request lists. All 11 screens were checked in Arabic RTL and English LTR at 1440, 768 and 390 px. No document or main-content horizontal overflow, broken loaded images, hydration errors or browser console errors were observed. Card clicks, Enter on navigation and pencil links, an independent linked product, direct refresh, return to a filtered list and resetting filters with an unrelated query parameter were verified. These checks used reads and navigation only.

Local main at `9147374` with accumulated changes passed 223/223 tests (baseline 219), TypeScript, ESLint and production build. The manifest retained all 30 application routes, `next-env.d.ts` retained its original bytes, and npm audit reported zero vulnerabilities. Four new integration tests cover path-based section selection, hierarchy and card links, resource filter resets and product sort-only reset.

## Taxonomy editor cleanup and category images — 2026-12-30

Category, brand and product-use create/edit routes now show one action-specific PageHeader with the existing contextual Back link. An edit form shows the saved record name separately. Product Organization navigation is confined to the lists. The optional parent picker offers Main category explicitly, keeps the saved reference on unrelated edits and checks ancestry across pages before offering a parent. The Backend remains authoritative for concurrent hierarchy changes.

The published [OpenAPI](https://api.pixelstoreonline.com/openapi.json) and [Postman examples](https://api.pixelstoreonline.com/postman-collection.json) document the taxonomy operations. Category reads expose imageUrl and imagePublicId. Create and versioned PATCH accept mediaId. Choosing a READY image submits its ID, an explicit saved-image detach submits null, and an unrelated edit omits the field. The image control previews the current selection, allows changing or removing it and can restore the original before saving.

The [public catalog data](https://api.pixelstoreonline.com/api/content?section=catalog) returned 20 categories. Only the top-level accessories category had an imageUrl. The Customer adapter maps this field to visualKey. The deployed catalog bundle uses the child’s visualKey on subcategory quick-browse tiles. Homepage category shortcuts use independently configured visuals. Read-only browser checks sampled the homepage, catalog and laptop landing page. The HTML for the homepage, catalog and accessories page contained zero image elements with the saved accessories URL. Subcategory image rendering with an assigned asset remains source-verified only because the returned child records had no image. Keep category-image selection available for subcategories. The visibility of the standalone media library remains an owner decision.

The enhanced shared dropdown had discarded options wrapped in React fragments. This explained the All-only status menu despite valid active/inactive contract values. The dropdown now includes those options independently of the results on the current page. Product category and brand filters hide their entire labeled control if no references are available. Shared Clear filters and the existing URL reset behavior remain in use.

Authenticated localhost checks covered 13 pages at 1440, 768 and 390 px in Arabic RTL and English LTR (78 combinations). The matrix covered all three taxonomy lists and their create/edit forms plus products, offers, services and requests. Each screen had one main heading, the expected navigation, and no observed horizontal overflow or broken loaded image. The service status filter accepted the Inactive option by keyboard and Clear filters restored the base URL. The new category form exposed the checked Main category radio and five selectable image thumbnails. No console errors or warnings were captured. Reads and local navigation only.

Verification on local main at 9147374 with accumulated work: baseline 223/223, final 226/226, six focused checks passed. TypeScript, ESLint, production build and git diff --check passed. The build retained all 30 application routes and preserved next-env.d.ts. npm audit reported zero vulnerabilities.

## Product Uses, root selection and inheritance preview — 2026-12-30

The live [version endpoint](https://api.pixelstoreonline.com/api/version) returned `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`. The [published OpenAPI 1.0.0](https://api.pixelstoreonline.com/openapi.json) and [Postman collection](https://api.pixelstoreonline.com/postman-collection.json) cover the protected product and taxonomy lists and their mutations. GET /api/admin/products has no use-case filter. The [taxonomy read handler](https://github.com/pixelstoresy2002-netizen/pixel-store-api/blob/9fd944caf246eb821b17c4eaea9adc3ad96c18fa/src/app/api/admin/taxonomy/%5Bkind%5D/route.ts) selects direct category IDs and the unfiltered relation count _count.products. The public schema does not promise an effective inherited applicability set. The product PATCH schema accepts useCaseTagIds with expectedUpdatedAt. Product POST omits useCaseTagIds.

Each list shares the first protected product page for its previews. Cards display the server count, up to three independently linked names and up to three directly associated root names before disclosure. Expanding a linked list shows five names per page and reads remaining product pages once per screen if names are still needed. A partial directory is never reported as a complete relationship list. The editor uses the same read-only product links.

The tag editor searches active categories, offers only roots identified by parentId === null, and preserves every existing child or unresolved ID in a separate review area. A root change sends the explicit direct IDs, including retained legacy IDs. No descendant expansion or migration occurs. On product create/edit, the optional read-only preview follows active ID/parentId chains of arbitrary depth. Cycles, incomplete chains and duplicate IDs cannot establish inherited eligibility. Only active direct matches are selectable on edit. An unrelated product update omits unchanged associations. LAP-69 owns server-side inheritance and reparenting semantics. LAP-115 tracks create-time product associations.

Authenticated localhost browser checks covered the Product Uses list and create/edit pages, a saved root-category product (Custom PC Builds) and a saved child-category product (Gaming Headsets). All five pages fit at 1440, 768 and 390 px in both languages (30 checks), with no observed horizontal overflow, broken loaded images or console errors. Gaming & Esports showed three of 18 names, expanded by keyboard to five per page, navigated to page two of four and collapsed. The tag editor showed five selectable roots and 14 retained direct child associations. The child product showed Everyday & Portable only in the inheritance preview. Changing its draft category to Laptops kept the direct Gaming & Esports selection. The draft was discarded. No production data was modified.

Verification on local main at 9147374 with accumulated work: 226/226 before editing, 229/229 after, six focused tests passed. TypeScript, ESLint, production build and git diff --check passed. The production manifest contains all 30 application routes. npm audit reported zero vulnerabilities and next-env.d.ts retained its pre-build contents.

## Product Uses drawer and search hints — 2026-12-31

The Product Uses list shows the name, status, edit pencil, up to two directly associated root categories and an overflow count. The linked-product count comes from the taxonomy record’s _count.products. Legacy child associations remain in the editor review area. Opening the native modal drawer fetches the protected product directory only when needed and shares it across uses on that screen. A zero count opens an empty drawer without a product read. Names appear in rows of five with contextual product editor links. Duplicate records, invalid pages and incomplete totals fail the directory read. Missing tag data or a mismatch with the assigned count is identified as incomplete.

Verified [OpenAPI 1.0.0](https://api.pixelstoreonline.com/openapi.json), [Postman](https://api.pixelstoreonline.com/postman-collection.json) and [Backend version](https://api.pixelstoreonline.com/api/version) at 9fd944caf246eb821b17c4eaea9adc3ad96c18fa. The Admin product list has no tag filter. The release source searches product names and SKU, category/use/service names in either language and slug, brand name and slug, offer titles in either language, and request customer name, phone, historical product names and SKU. Banners and media have no text query. Nested product and category pickers use their corresponding server queries. Suitable Uses searches the bilingual use names. Searchable dropdowns match displayed option labels.

On localhost, nine screens were checked in Arabic RTL and English LTR at 1440, 768 and 390 px (54 checks). The Gaming & Esports card summarized five roots as two names and +3, independently of its 18 assigned products. Opening the modal retained the measured card height of 138.67 px. The drawer showed five product links on its first page and advanced to page two of four. Verified initial close-button focus, forward and reverse Tab containment, Escape and backdrop dismissal, focus restoration, editor navigation, Back and refresh. A hovered product link showed an underline and no box shadow, while keyboard focus had a visible outline. The drawer mirrored its desktop/tablet placement and fit the mobile viewport. No horizontal overflow or Admin console/hydration errors were observed. All four live uses had products. A separate loopback browser fixture rendered the same component with a zero count and verified the bilingual empty message and absence of pagination. No production business data was changed.

Local main at 7a6117b: baseline 229/229, final 230/230. TypeScript, ESLint, production build, npm audit (zero vulnerabilities) and git diff --check passed. The production manifest contained all 30 application routes and next-env.d.ts retained its pre-build contents. LAP-69 and LAP-115 retain their existing scope.

## Product Uses cards, centered product search and search direction — 2026-12-31

The use name is now a native edit link extending over the card. Status, two root-category names plus any overflow, the assigned product count and an independent View products button fit in three compact rows. The editor retains direct child-category associations. Opening or searching the read-only dialog does not change assignments.

The centered native dialog keeps the heading and search visible above a single scrolling list. On demand, the shared directory reads GET /api/admin/products with limit=50, sort=sku, order=asc and the server page number through totalPages. Published OpenAPI 1.0.0 documents no use-case filter. Product IDs identify rows and stored useCaseTags identify links. Missing relationship data or a disagreement with the taxonomy count is disclosed. A failed scan exposes no partial search results and can be retried. Separate paginated reads do not provide an atomic snapshot during concurrent changes.

Search hints use ordinary bilingual wording and a Unicode ellipsis. List inputs, picker inputs and searchable comboboxes take their explicit direction from the application language. The underlying server queries are unchanged.

Authenticated localhost checks covered both languages, the 18-product Gaming use, independent edit and product navigation, focus entry and wrap, Escape, backdrop and focus restoration. Searching for Kingston KC3000 found the eighteenth product and opened its editor with the Product Uses list as the return destination. A nonmatching query displayed the empty search state. The centered dialog measured 704 px at desktop/tablet widths of 1440/768 and 356 px at 390. Internal scrolling worked with the background locked and no observed horizontal overflow. Checked typed and empty searches in Products, Requests, Categories, Brands, Services, Product Uses and the category relationship picker. No business writes were performed. LAP-69, LAP-115 and LAP-68 retain their existing scopes.

Verification on local main at 7a6117b passed with 230/230 tests before editing and 232/232 after. TypeScript, ESLint, the production build and git diff --check passed. The build manifest contains 30 application routes, npm audit reported zero vulnerabilities and next-env.d.ts retained its original contents.

## Product Use editor and safe root selection — 2026-12-31

Create and edit use the same centered form, shared PageHeader and FormActions. The saved bilingual name supplies edit context. The basic information group contains both names and the active state. Applicable categories appear as active root checkboxes with no duplicate selection list. Up to nine choices fit on one selector page. Larger lists retain selections across local search and pagination. Saved uses reuse the existing LinkedProducts dialog and server count. The creation form has no saved product count. The old child association list is no longer rendered.

Reviewed the [published AdminTaxonomyUpdate schema](https://api.pixelstoreonline.com/openapi.json), the Postman collection and the [reference mutation handler](https://github.com/pixelstoresy2002-netizen/pixel-store-api/blob/9fd944caf246eb821b17c4eaea9adc3ad96c18fa/src/lib/data/admin-taxonomy-mutations.ts). A tag PATCH with categoryIds replaces the entire relation and requires every submitted category to be active. Omission preserves assignments. Name-only and status-only updates omit categoryIds and carry expectedUpdatedAt. Root selection changes retain the other original IDs. A retained descendant blocks clearing its saved root. An unresolved or cyclic path cannot establish a safe removal. Unsupported clicks leave the checkbox and the rest of the draft intact. Before a relationship write the client re-reads the category directory and checks the changed roots. Tag optimistic concurrency still applies. This read and the tag write are separate requests; atomic coordination with simultaneous category reparenting requires Backend support. LAP-69 owns inheritance and LAP-115 owns create-time product relationship parity.

Authenticated localhost verification covered creation and editing in Arabic and English at 1440, 768 and 390 px. All twelve combinations fit without horizontal overflow. Five actual root categories displayed in three, two and one column respectively. Name inputs were equal width on desktop, stacked on mobile, and retained their own RTL/LTR direction. Inputs and root options measured at least 44 px high. Neither form displayed legacy details or taxonomy navigation tabs. In the Gaming use editor, attempting to clear Laptops by keyboard left it selected, showed a localized explanation and retained visible focus. The shared dialog opened all 18 linked product rows and Discard returned to the list. No console or hydration errors were observed. No production write was submitted.

Local main at 7a6117b. Baseline 232/232 tests. Final 234/234 tests, TypeScript, ESLint and production build passed. The manifest contains 30 application routes. npm audit reported zero vulnerabilities. git diff --check passed and next-env.d.ts retained its pre-build contents.

## Shared action styles and clickable resource cards — 2026-12-31

Computed styles on authenticated localhost showed that the Product Use title matched the ordinary anchor hover selector. The former list trigger had a zero radius, 2.4 px inline padding and a one-pixel outer hover shadow. The editor overrode its background, height and padding. The shadow produced the tight rectangle even while the button did not have keyboard focus.

The saved use's native editor link now covers the card and has a localized accessible name. The title is plain text. The linked-products button is a separate control above the card link. Both the trigger and the Add product use link use admin-action admin-action-primary. The shared primary class provides purple hover and pressed states and a disabled treatment. The unsaved create form shows the disabled trigger and a localized explanation, without a fabricated count, modal or product-directory fetch. The dashboard's View products shortcut also uses this class and continues to navigate to the product list. Resource pencil links now show keyboard focus around their card surface. Ordinary text links retain their hover underline.

Arabic and English browser checks covered the list, creation and editing at 1440, 768 and 390 px. Enabled list and editor triggers matched the Add link in background (#7040a5), foreground (white), padding (6 px / 13.6 px), radius (8.8 px), height (40 px with a fine pointer), font and transition. Both hovered controls reached #60328f with no shadow, underline or change to their box dimensions. The disabled trigger retained the shared dimensions with opacity 0.5 and an accessible description. Forward and reverse Tab moved between the card and its separate button. The keyboard focus outline was 3 px. Enter opened the saved editor; the button opened 18 scrollable links and search found the KC3000. Escape restored keyboard focus; closing with the mouse restored focus without a keyboard ring. A category pencil link also showed a full-card ring. Checked form actions, list navigation and mobile modal fit. No horizontal overflow, console errors or hydration errors were observed. Phone-width tests used pointer input; the isolated browser does not expose native touch input.

Local main at 7a6117b. All 235 tests passed. TypeScript, ESLint, the production build and git diff --check passed. The build contained 30 application routes, npm audit found zero vulnerabilities and next-env.d.ts retained its pre-build content. No production business writes were made.

The owner confirmed that a touchscreen is currently unavailable. Direct touch verification of the View products button and card navigation is deferred.

## Quick brand management — 2026-12-31

The Brands list supports inline rename, activation and creation in a compact dialog. Search, status, seven-row pagination, list URL state and the dedicated create/edit routes remain available. Rename and status updates use the same guarded writer as the dedicated editor. Each PATCH contains the changed field, id and the original expectedUpdatedAt. A successful write triggers a protected GET for the current query. Rejected edits retain their drafts. An uncertain write offers a list refresh and blocks resubmission within the open form.

Verified the published OpenAPI 1.0.0, Postman examples and Backend release 9fd944caf246eb821b17c4eaea9adc3ad96c18fa. The protected collection is GET/POST/PATCH /api/admin/taxonomy/brands. Creation uses the shared slug generator. The trimmed name is required and limited to 200 characters. The public brand list includes active brands, and public product queries require an active brand. The Backend prevents deactivation while any product references the brand. The list disables that action when its confirmed product count is positive and handles TAXONOMY_REFERENCED if the relationship changes concurrently.

Authenticated localhost browser checks used existing records for reads. Twelve brands occupied pages of seven and five. Searching Lenovo returned one match and hid pagination. The inactive filter returned an empty result, and clearing filters restored the list. Both dedicated routes loaded. Arabic RTL and English LTR were checked at 390, 768 and 1440 px without overlapping actions or horizontal overflow. The mobile inline form fit in both directions. Hover changed the row background without underlining the name. Opening rename selected the saved name, Escape restored pencil focus, and opening the dialog focused its name field.

A loopback-only browser fixture exercised the actual brand controls and guarded serializer with in-memory responses and network connections blocked by CSP. Enter saved a rename; a simulated 409 preserved the typed name; the switch deactivated and reactivated the fixture; adding an active brand closed the dialog, restored trigger focus and showed the saved record. No browser console errors were observed in these checks. Production business records were only read.

Local main at 7a6117b. The baseline passed 235 tests; the final suite passed 241/241 including six new brand regressions. TypeScript, ESLint, the production build and git diff --check passed. The build retained all 30 application routes and next-env.d.ts retained its original contents. npm audit reported zero vulnerabilities.

## Category management and optional images — 2026-12-31

Category cards use a single native editor link with a full-card hit target and keyboard focus. Seven items per page, taxonomy navigation, filter queries and the editor return URL are preserved. Create and edit share a centered form with bilingual names, active status, organization and an optional image. The parent combobox searches the complete validated directory (protected pages of up to 50). It excludes self, descendants, cycles, missing paths and inactive candidates. An unavailable saved parent is retained on unrelated edits. Selecting Main category explicitly clears the parent on PATCH.

**Image contract.** Reviewed OpenAPI 1.0.0, Postman, Swagger and the deployed release at 9fd944caf246eb821b17c4eaea9adc3ad96c18fa. POST /api/admin/media accepts one JPEG, PNG or WebP up to 3 MiB. The shared uploader validates the signature, reuses the file-scoped idempotency key on an uncertain retry and confirms READY through GET /api/admin/media. Upload changes the draft selection. POST /api/admin/taxonomy/categories accepts an optional READY mediaId in the initial request. PATCH accepts a replacement mediaId or null for explicit detach and requires expectedUpdatedAt. Omitting mediaId preserves the stored association. Detaching makes no media deletion request.

**Read-back dependency.** The protected GET /api/admin/taxonomy/categories returned 20 records without imageUrl or imagePublicId. Accessories & Peripherals had an image in GET /api/content?section=catalog for the same ID. The editor prefers the protected projection and uses an exact public category-ID match for display when both fields are absent. Missing public records and read failures show an unavailable preview, preserve the saved association on unrelated edits and do not offer a blind detach. The public URL is never converted into a media ID. Reliable previews for non-public records require nullable image fields on the protected DTO. Evidence was added to the existing [LAP-115](https://linear.app/lap-store/issue/LAP-115#comment-7507094b-da11-425b-86cb-c62b6bbcfec0).

**Browser acceptance.** Authenticated localhost checks covered the categories list, creation, Laptops root, New Laptops child and the saved Accessories & Peripherals image. Enter followed the filtered card link, and discarding returned to the Laptop search. The parent control supported search, clear and reassignment in the draft; searching Laptop from the Laptops editor excluded its descendants. The paginated library opened in a native modal, selected a thumbnail and returned focus. Removing the Accessories image and discarding restored its existing preview on reopen. The Arabic and English lists and create form fit 1440, 768 and 390 px. Name fields were side by side at desktop width and stacked at 390 px. The picker was 352 px wide on a 390 px viewport. No console or hydration errors were observed in the sampled views.

A loopback browser fixture ran the category image component, actual upload client, READY verification and category serializer against in-memory responses, with external API connections blocked. The device picker accepted qa/fixtures/lap-103-acceptance.png. The corresponding existing QA delivery image decoded at 32 by 32. Category association occurred only after the separate fixture Save action. These checks made no production upload, category write or deletion.

Local main at 7a6117b. The prior 241-test baseline grew to 245/245 passing tests. TypeScript, ESLint, production build and git diff --check passed. The build retained 30 application routes; next-env.d.ts retained its pre-build contents. npm audit reported zero vulnerabilities.

## 2027-01-01 — Shared selectors, categories, brands and Product Uses

Ordinary dropdowns use the shared Headless UI listbox or searchable combobox. The initial server render displays a disabled matching trigger until hydration. Searchable and paginated reference pickers retain their existing data sources. Category rows span the listing width and display the immediate parent's localized name. Brand actions share a compact group, and referenced brands explain their restriction at the switch. Product Uses cards and both editor routes share the soft-purple View products action.

**Category status contract.** The reviewed Backend reported `9fd944caf246eb821b17c4eaea9adc3ad96c18fa`. The versioned `PATCH /api/admin/taxonomy/categories` sends only `id`, `expectedUpdatedAt` and `isActive` for a switch change. Deactivation removes the category from the public catalog. The mutation rejects linked products, child categories and use-case tag references. Activation checks the ancestor chain. The list exposes product and child counts. Restrictions outside the list projection are enforced by the Backend. After confirmation the switch waits for protected list read-back. Conflicts and ambiguous outcomes require a list reload. The original editor, media association and hierarchy fields retain their existing behavior.

**Browser evidence.** Authenticated localhost checks covered categories, brands and Product Uses in Arabic and English at 1440, 768 and 390 CSS pixels. The sampled lists had no horizontal overflow. The category parent combobox opened, searched, selected a child and returned to Main category in an unsaved draft. Category switches showed a contextual restriction on hover and a visible keyboard focus ring. Brand rename cancelled with Escape and returned focus, and the Add brand dialog opened. The linked-products search dialog opened from the list and the edit route. The create route explained its disabled action. Product, offer, service and request filters accepted keyboard selection. Outside-click and Escape dismissed the sampled popups. No console warnings or errors were observed in the sampled authenticated tab. The widths were emulated in the desktop browser.

**Write verification.** An isolated loopback browser fixture with network connections blocked confirmed deactivation and reactivation through the actual category switch and serializer with in-memory PATCH and GET responses. Automated route fixtures also checked duplicate submissions, conflict recovery, unchanged navigation context, and fresh concurrency tokens. Production records were not changed. No new Backend dependency or Linear issue was introduced.

Verification on local main at 0e1b1fa plus the working tree: 249/249 tests passed (previous baseline 245). TypeScript, ESLint, production build and git diff --check passed. The route manifest contains 30 application routes. npm audit reported zero vulnerabilities. The pre-build and post-build SHA-256 of next-env.d.ts matched.
