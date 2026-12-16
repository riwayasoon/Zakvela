/* تسعير تخصيص الاستوديو: حسابات نقية بلا DOM.
   النص بسعر حسب حجم الخط الفعلي، والصورة بسعر حسب نسبة التكبير. */

// نظام تسعير النص (يُستخدم إن تعذّر قياس المساحة الحقيقية)
const FONT_SIZE_PRICE_TIERS = [
  { minPx: 10, maxPx: 18, price: 1800, label: 'نص صغير' },
  { minPx: 20, maxPx: 40, price: 2000, label: 'نص كبير' },
];

export function getTextPriceInfo(px, widthMultiplier) {
  const eff = Math.round(px * widthMultiplier);
  for (const tier of FONT_SIZE_PRICE_TIERS) {
    if (eff >= tier.minPx && eff <= tier.maxPx) return tier;
  }
  return FONT_SIZE_PRICE_TIERS[FONT_SIZE_PRICE_TIERS.length - 1];
}

// تسعير الصورة: سعر ثابت حسب نسبة التكبير (10%–45% = صغير، 50%–100% = كبير)
// — مطابق تماماً لتسعير المورد
const IMAGE_SMALL_PRICE = 1800;
const IMAGE_LARGE_PRICE = 2000;
const IMAGE_SIZE_THRESHOLD_PCT = 50;

export function getImagePriceByScale(scalePct) {
  const isLarge = scalePct >= IMAGE_SIZE_THRESHOLD_PCT;
  return {
    price: isLarge ? IMAGE_LARGE_PRICE : IMAGE_SMALL_PRICE,
    label: isLarge ? 'تصميم كبير' : 'تصميم صغير',
    areaCm2: null,
  };
}

/* المجموع وتفصيله كما يعرضهما سطر التخصيص في بطاقة السعر. */
export function computeDesignSurcharge({ text, fontSize, widthMultiplier, designOnShirtEnabled, hasImage, imgScalePct }) {
  let total = 0;
  const parts = { text: null, image: null };

  if ((text || '').trim().length > 0) {
    const tierInfo = getTextPriceInfo(fontSize, widthMultiplier);
    const textInfo = { price: tierInfo.price, label: tierInfo.label, areaCm2: null };
    total += textInfo.price;
    parts.text = textInfo;
  }

  if (designOnShirtEnabled && hasImage) {
    const info = getImagePriceByScale(imgScalePct);
    total += info.price;
    parts.image = info;
  }

  return { total, parts };
}
