/* تسعير تخصيص الاستوديو: حسابات نقية بلا DOM.
   النص بسعر حسب حجم الخط الفعلي، والصورة بسعر حسب نسبة التكبير. */

// نظام تسعير النص: شرائح متصلة بلا فجوات — كل حجم فعّال له شريحة واحدة
// (≤18 صغير، >18 كبير؛ ما فوق الحد الأقصى للخط يبقى «كبير» لا أغلى).
export const FONT_SIZE_PRICE_TIERS = [
  { maxPx: 18, price: 1800, label: 'نص صغير' },
  { maxPx: Infinity, price: 2000, label: 'نص كبير' },
];

export function getTextPriceInfo(px, widthMultiplier) {
  const eff = Math.round((Number(px) || 0) * (Number(widthMultiplier) || 1));
  return FONT_SIZE_PRICE_TIERS.find(tier => eff <= tier.maxPx);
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
