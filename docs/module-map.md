# خريطة الوحدات وعقد التواصل

## المنسّقان
- `assets/js/catalog.js`: تنسيق فقط — يبني `ui` ويربط الوحدات والأفعال
  (`data-action`) والتحميل الكسول (البيضة، ضغطة السعر، الاستوديو).
- `assets/js/catalog-studio.js`: حالة الاستوديو وتنسيق وحداته الفرعية،
  ويسجّل واجهته في عقد الأحداث. يُحمَّل كسولاً (انظر أسفله).

## عقد التواصل (`assets/js/modules/events.js`)
لا `window` globals إطلاقاً بين الوحدات. التواصل العابر يمر حصراً عبر:
- أحداث مسماة بثوابت `CatalogEvents`: `COLOR_CHANGED` (سلايدر ← استوديو)،
  `DESIGN_SURCHARGE` (استوديو ← عرض السعر)، `DESIGN_UPLOAD_CHANGED`
  (رفع التصميم ← استوديو)، `ITEMS_DESIGN_CHANGED` (القطع ← السعر)،
  `DELIVERY_PRICE_CHANGED` (التوصيل ← السعر)، `ORDER_RESET`،
  `EGG_CLOSE_REQUEST`. أحداث الحالة تعيد آخر قيمة للمشترك المتأخر، فلا
  يهم ترتيب التحميل — وهذا ما يجعل تحميل الاستوديو كسولاً آمناً.
  اسم حدث غير معروف أو واجهة ناقصة = خطأ صريح، لا `?.` صامتة.
- واجهة الاستوديو المسجلة `registerStudio({designStatus,
  getTextDesignImage, exportDesignPNG, resetDesign})` ويطلبها نظام
  الطلب بـ`getStudio()` بعد انتظار `ensureStudio` (محمّل الكتالوج).
- التنبيهات والصوت استيراد مباشر (`toast.js`/`sound.js`) لا globals.

## وحدات الكتالوج (`assets/js/modules/`)
- `data.js` الولايات وأسعار التوصيل · `state.js` الحالة المركزية
  بمثبّتات تحقق/قصّ ومعرّفات مشتقة (`colorId`/`sizeId`) ·
  `pricing.js` حسابات السعر النقية · `sheet.js` ورقة الاختيار بواجهة
  عامة (`refreshItems`، بلا خصائص خاصة على DOM) · `slider.js` سلايدر
  الألوان وكاروسيل المقاسات (بلور WebGL + لوحة مفاتيح/ARIA راديو) ·
  `delivery.js` الولاية/المنطقة وأسعار التوصيل (العاصمة منزل فقط) ·
  `multi-picker.js` القطع الإضافية · `price-display.js` عرض السعر
  (مجموع شامل التوصيل، رسم على المصممة فقط) · `order.js` +
  `order-api.js` الطلب · `design-upload.js` رفع التصميم ·
  `toast.js` التنبيهات · `sound.js` الصوت.

## وحدات الاستوديو
- `studio-pricing.js` تسعير التخصيص (نقي، شرائح متصلة) ·
  `studio-export.js` تصدير PNG · `studio-zoom.js` عدسة التكبير ·
  `studio-drag.js` سحب الطبقات · `studio-font.js` الخطوط.

## التحميل الكسول (dynamic import)
- `catalog-studio.js` + وحداته: عند اقتراب قسم الاستوديو (600px) أو
  أول تركيز/ضغطة داخله، ويُنتظر حتماً قبل إرسال الطلب.
- `egg.js`: عند الاقتراب من علامة ZV أو أول ضغطة عليها (الضغطة الأولى
  تُمرَّر للوحدة فلا تضيع).
- `price-longpress.js`: عند اقتراب شريط السعر من الشاشة
  (IntersectionObserver بهامش 200px).
- `water.js` + `sound.js`: عند أول إرسال طلب فعلي.

## CSS
- `assets/css/tokens.css`: المتغيرات المشتركة (منها درجات الأبيض
  الشفافة) و`.topbar` و`.u-hidden` والتركيز/reduced-motion؛ تُحمَّل
  قبل CSS كل صفحة، والصفحة المختلفة بصرياً تعيد تعريف ما يختلف فقط.
- ترتيب كتالوج: tokens ← base ← form ← price ← studio ← pull-refresh
  (التتابع مهم). `pull-refresh.css` مشترك index/catalog فقط.
- `.mi-dot` معرّفة مرة واحدة في `catalog-price.css`.
- CSP بلا `unsafe-inline`: لا أنماط مضمّنة في HTML (يفحصها check).

## بوابة كل تغيير
`npm run fingerprint` ثم `npm test` (فحص شامل الثوابت والرؤوس + lint +
دخان) و`npm run e2e` خضراء قبل أي نشر — وCI يفرضها كلها مع بصمة نظيفة.
