'use strict';
/* فحص ثوابت الواجهة مقابل نموذج منتج الخلفية (بند 16).
   لماذا هذا الحل: توليد ثوابت الواجهة من الخلفية يربط نشرَي مستودعين
   منفصلين بخطوة بناء، ونسخ القيم يدوياً بلا فحص هو ما سمح بالانحراف.
   الفحص الآلي يبقي كل مستودع مستقل النشر ويمسك أي انحراف قبل النشر.
   المصدر: ../Botzakvela/src/shared/{product,pricing,validation}.js إن وُجد
   (تطوير محلي)، وإلا scripts/constants-snapshot.json — نسخة موثقة من
   قيم الخلفية تُحدَّث بـ: node scripts/check-constants.js --write-snapshot
   وعند وجود الخلفية يُفحص تطابق اللقطة معها أيضاً فلا تتقادم صامتاً. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const backendShared = path.join(root, '..', 'Botzakvela', 'src', 'shared');
const snapshotPath = path.join(__dirname, 'constants-snapshot.json');
let failed = false;
const fail = msg => { console.error(`CONSTANTS DRIFT: ${msg}`); failed = true; };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const check = (name, front, back) => {
  if (!eq(front, back)) fail(`${name}: frontend=${JSON.stringify(front)} backend=${JSON.stringify(back)}`);
};

/* ── قيم الخلفية: حية إن أمكن، وإلا اللقطة الموثقة ── */
function readBackend() {
  const product = require(path.join(backendShared, 'product.js')).DEFAULT_PRODUCT;
  const pricing = require(path.join(backendShared, 'pricing.js'));
  const validationSrc = fs.readFileSync(path.join(backendShared, 'validation.js'), 'utf8');
  const grab = re => { const m = validationSrc.match(re); return m ? m[1] : null; };
  return {
    basePrice: product.basePrice,
    oldPrice: product.oldPrice,
    priceStep: product.priceStep,
    colors: product.colors.map(c => c.label),
    colorIds: product.colors.map(c => c.id),
    sizes: product.sizes,
    designSurcharges: product.designSurcharges,
    minStudioDesignSurcharge: product.minStudioDesignSurcharge,
    quantity: product.quantity,
    quantityDiscounts: product.quantityDiscounts,
    quantityDiscountCap: product.quantityDiscountCap,
    deliveryPrices: pricing.DELIVERY_PRICES,
    phonePattern: grab(/(\/\(\?:\\\+213\|0\)\(5\|6\|7\)\\d\{8\}\/)/) || grab(/(\/\^[^/]*\\d\{8\}\$\/)/),
    nameMaxLength: Number(grab(/name\.length > (\d+)/)),
    notesMaxLength: Number(grab(/notes\.length > (\d+)/)),
  };
}

const hasBackend = fs.existsSync(path.join(backendShared, 'product.js'));
let backend;
if (hasBackend) {
  backend = readBackend();
  if (process.argv.includes('--write-snapshot')) {
    fs.writeFileSync(snapshotPath, JSON.stringify(backend, null, 1) + '\n');
    console.log('constants snapshot written from backend');
  } else if (fs.existsSync(snapshotPath)) {
    const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
    if (!eq(snapshot, backend)) {
      fail('constants-snapshot.json is stale vs backend; run: node scripts/check-constants.js --write-snapshot');
    }
  } else {
    fail('constants-snapshot.json missing; run: node scripts/check-constants.js --write-snapshot');
  }
} else {
  console.warn('check-constants: backend not found, using documented snapshot (CI standalone mode)');
  backend = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
}

/* ── قيم الواجهة: تُقرأ بتنفيذ الوحدات النقية في vm ── */
function loadModule(rel, expose) {
  const code = fs.readFileSync(path.join(root, rel), 'utf8')
    .replace(/^import .*$/gm, '')
    .replace(/export (const|async function|function)/g, '$1');
  const ctx = {};
  vm.runInNewContext(code + `;this.__x = { ${expose} };`, ctx, { filename: rel });
  return ctx.__x;
}

const pricing = loadModule('assets/js/modules/pricing.js',
  'BASE_PRICE, BASE_PRICE_OLD, MAX_QTY, NAME_MAX_LENGTH, NOTES_MAX_LENGTH, PRICE_STEP, getDiscountByQty');
const studio = loadModule('assets/js/modules/studio-pricing.js',
  'FONT_SIZE_PRICE_TIERS, getImagePriceByScale, computeDesignSurcharge');
const slider = loadModule('assets/js/modules/slider.js', 'COLORS, SIZES');
const data = loadModule('assets/js/modules/data.js', 'DELIVERY_PRICES');
const stateModule = loadModule('assets/js/modules/state.js', 'COLOR_IDS, SIZE_IDS');

check('BASE_PRICE', pricing.BASE_PRICE, backend.basePrice);
check('BASE_PRICE_OLD', pricing.BASE_PRICE_OLD, backend.oldPrice);
check('PRICE_STEP', pricing.PRICE_STEP, backend.priceStep);
check('MAX_QTY', pricing.MAX_QTY, backend.quantity.max);
check('NAME_MAX_LENGTH', pricing.NAME_MAX_LENGTH, backend.nameMaxLength);
check('NOTES_MAX_LENGTH', pricing.NOTES_MAX_LENGTH, backend.notesMaxLength);
check('COLORS', slider.COLORS, backend.colors);
check('SIZES', slider.SIZES, backend.sizes);
check('COLOR_IDS', stateModule.COLOR_IDS, backend.colorIds);
check('SIZE_IDS', stateModule.SIZE_IDS, backend.sizes);

/* خصم الكمية لكل كمية مسموحة (يشمل سقف fromQty) */
for (let qty = backend.quantity.min; qty <= backend.quantity.max; qty++) {
  const back = qty >= backend.quantityDiscountCap.fromQty
    ? backend.quantityDiscountCap.percent
    : (backend.quantityDiscounts[qty] ?? 0);
  check(`discount qty=${qty}`, pricing.getDiscountByQty(qty), back);
}

/* رسوم الاستوديو: كل تركيبة نص/صورة ممكنة يجب أن تكون رسماً شرعياً خادمياً،
   وأصغر رسم غير صفري = حد الاستوديو الأدنى خادمياً */
const textPrices = [...new Set(studio.FONT_SIZE_PRICE_TIERS.map(t => t.price))];
const imagePrices = [...new Set([studio.getImagePriceByScale(10).price, studio.getImagePriceByScale(100).price])];
const combos = new Set([0]);
for (const t of textPrices) combos.add(t);
for (const i of imagePrices) combos.add(i);
for (const t of textPrices) for (const i of imagePrices) combos.add(t + i);
check('studio surcharge combos', [...combos].sort((a, b) => a - b),
  [...backend.designSurcharges].sort((a, b) => a - b));
check('min studio surcharge', Math.min(...[...combos].filter(v => v > 0)),
  backend.minStudioDesignSurcharge);

/* جدول التوصيل كاملاً: 58 ولاية، منزل/مكتب/فئة/تسمية */
check('DELIVERY_PRICES wilaya count', Object.keys(data.DELIVERY_PRICES).length, 58);
check('DELIVERY_PRICES', data.DELIVERY_PRICES, backend.deliveryPrices);

/* تعبير الهاتف نفسه حرفياً في الطرفين */
const orderSrc = fs.readFileSync(path.join(root, 'assets/js/modules/order.js'), 'utf8');
const frontPhone = (orderSrc.match(/(\/\^[^/]*\\d\{8\}\$\/)/) || [])[1] || null;
check('phone pattern', frontPhone, backend.phonePattern);

/* أسعار HTML الابتدائية وJSON-LD لا تنحرف عن النموذج */
const catalogHtml = fs.readFileSync(path.join(root, 'catalog.html'), 'utf8');
const htmlPrice = Number((catalogHtml.match(/id="priceAmount">(\d+)</) || [])[1]);
const htmlOld = Number((catalogHtml.match(/id="priceOld">(\d+)/) || [])[1]);
check('catalog.html initial price', htmlPrice, backend.basePrice);
check('catalog.html initial old price', htmlOld, backend.oldPrice);
for (const block of catalogHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
  const ld = JSON.parse(block[1]);
  const offer = ld.offers || (ld['@graph'] || []).find(n => n.offers)?.offers;
  if (offer) check('JSON-LD offer price', Number(offer.price), backend.basePrice);
}

if (failed) process.exit(1);
console.log(`constants check ok (${hasBackend ? 'live backend' : 'snapshot'} source)`);
