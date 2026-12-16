# خريطة الوحدات وعقد التواصل

## المنسّقان
- `assets/js/catalog.js` (167 سطراً): تنسيق فقط — يبني `ui` ويربط الوحدات
  والأفعال (`data-action`) والتحميل الكسول.
- `assets/js/catalog-studio.js` (352 سطراً): حالة الاستوديو وتنسيق وحداته
  الفرعية، ويسجّل واجهته في عقد الأحداث.

## عقد التواصل (`assets/js/modules/events.js`)
لا `window` globals إطلاقاً بين الوحدات. التواصل العابر يمر حصراً عبر:
- أحداث مسماة بثوابت `CatalogEvents`: `COLOR_CHANGED` (سلايدر ← استوديو)،
  `DESIGN_SURCHARGE` (استوديو ← عرض السعر)، `EGG_CLOSE_REQUEST`
  (ورقة الاختيار/زر الإغلاق ← البيضة). أحداث الحالة تعيد آخر قيمة
  للمشترك المتأخر، فلا يهم ترتيب تحميل السكربتين. اسم حدث غير معروف
  أو واجهة ناقصة = خطأ صريح، لا `?.` صامتة.
- واجهة الاستوديو المسجلة `registerStudio({designStatus,
  getTextDesignImage, exportDesignPNG})` ويطلبها نظام الطلب بـ
  `getStudio()` عند الإرسال.
- التنبيهات والصوت استيراد مباشر (`toast.js`/`sound.js`) لا globals.

## وحدات الكتالوج (`assets/js/modules/`)
- `data.js` الولايات وأسعار التوصيل · `state.js` الحالة المركزية ·
  `pricing.js` حسابات السعر النقية · `sheet.js` ورقة الاختيار ·
  `slider.js` سلايدر الألوان وكاروسيل المقاسات (بلور WebGL + لوحة
  مفاتيح/ARIA راديو) · `delivery.js` الولاية/المنطقة وأسعار التوصيل ·
  `multi-picker.js` القطع الإضافية · `price-display.js` عرض السعر ·
  `order.js` + `order-api.js` الطلب · `design-upload.js` رفع التصميم ·
  `toast.js` التنبيهات · `sound.js` الصوت.

## وحدات الاستوديو
- `studio-pricing.js` تسعير التخصيص (نقي) · `studio-export.js` تصدير
  PNG · `studio-zoom.js` عدسة التكبير · `studio-drag.js` سحب الطبقات ·
  `studio-font.js` الخطوط.

## التحميل الكسول (dynamic import)
- `egg.js`: عند الاقتراب من علامة ZV أو أول ضغطة عليها (الضغطة الأولى
  تُمرَّر للوحدة فلا تضيع).
- `price-longpress.js`: عند اقتراب شريط السعر من الشاشة
  (IntersectionObserver بهامش 200px).
- `water.js` + `sound.js`: عند أول إرسال طلب فعلي.

## CSS
- `assets/css/tokens.css`: المتغيرات المشتركة، تُحمَّل قبل CSS كل صفحة؛
  الصفحة المختلفة بصرياً تعيد تعريف ما يختلف فقط في ملفها.
- ترتيب كتالوج: tokens ← base ← form ← price ← studio (التتابع مهم).

## بوابة كل تغيير
`npm run fingerprint` ثم `npm test` (فحص + lint + دخان) و`npm run e2e`
خضراء قبل أي نشر.
