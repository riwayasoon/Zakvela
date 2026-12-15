# خريطة الاعتماديات وخطة تفكيك الوحدات (المرحلة 2)

## البنية الحالية
- `catalog.js`: 3 إغلاقات IIFE (1-2229 الرئيسي، 2231-2619، 2622-2870).
- `catalog-studio.js`: إغلاق واحد (6-848).
- التواصل بينهما عبر `window`: 
  - من الكتالوج: updateRegions, hideToast, showToast, setDesignSurcharge,
    zvSound, closeEgg, changeQty, submitOrder, resetForm
  - من الاستوديو: syncDesignMockup, exportDesignPNG, getTextDesignImage,
    tdzDesignStatus
- البيانات المشتركة globals: DZ_REGIONS, DELIVERY_PRICES من catalog-data.js.

## ترتيب الاستخراج المخطط (وحدة في كل التزام، بوابة E2E بعد كل واحدة)
1. `assets/js/modules/data.js` — الولايات والأسعار (ES module exports)
2. `assets/js/modules/state.js` — حالة مركزية + أحداث تغيير
3. `assets/js/modules/pricing.js` — حسابات نقية
4. `assets/js/modules/ui-*.js` — سلايدر/مقاسات/ورقة اختيار/تنبيهات
5. `assets/js/modules/sound.js`
6. `assets/js/modules/order.js`
7. `assets/js/modules/studio-*.js`
8. إزالة onclick المضمنة ثم تشديد CSP (حذف unsafe-inline للسكريبتات)

## بوابة كل مرحلة
`npm test` (فحص + lint + دخان) و`npm run e2e` (توصيف + لقطة بصرية) خضراء،
وإلا يُعكس التزام تلك الوحدة وحدها.
