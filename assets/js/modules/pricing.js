/* حسابات تسعير نقية — مطابقة لمنطق خادم الطلبات.
   حدود موحّدة مع الخلفية (سقف واحد لكل حد، لا قيمتان):
   - الكمية: 1..MAX_QTY (10) — على الخلفية فرض السقف نفسه.
   - القطع الإضافية items: طولها = qty-1 حتماً.
   - الاسم ≤ NAME_MAX_LENGTH، الملاحظات ≤ NOTES_MAX_LENGTH. */
export const BASE_PRICE = 2400;
export const BASE_PRICE_OLD = 3000;
export const MAX_QTY = 10;
export const NAME_MAX_LENGTH = 80;
export const NOTES_MAX_LENGTH = 500;
const PRICE_STEP = 20;

export function getDiscountByQty(qty) {
  const discountTable = { 1: 0, 2: 5, 3: 8, 4: 10, 5: 12, 6: 13, 7: 14 };
  if (qty >= 7) return 15;
  return discountTable[qty] ?? 0;
}

export function roundPrice(value) {
  return Math.round(value / PRICE_STEP) * PRICE_STEP;
}

export function clampQty(qty) {
  const n = Math.trunc(Number(qty));
  if (!Number.isFinite(n)) return 1;
  return Math.min(MAX_QTY, Math.max(1, n));
}

/* عرض سعر كامل ومتسق: رسم التصميم على القطع المصممة فقط
   (الأولى + من فعّل «نفس التصميم»)، والمجموع شامل التوصيل متى عُرف.
   deliveryPrice = null يعني لم تُختر الولاية/الوضع بعد. */
export function computeQuote({ qty, designSurcharge = 0, designedPieces = 1, deliveryPrice = null }) {
  const q = clampQty(qty);
  const discount = getDiscountByQty(q);
  const unitBase = roundPrice(BASE_PRICE * (1 - discount / 100));
  const surcharge = Math.max(0, Math.round(Number(designSurcharge) || 0));
  const designed = surcharge > 0
    ? Math.min(q, Math.max(1, Math.trunc(Number(designedPieces)) || 1))
    : 0;
  const subtotal = unitBase * q + surcharge * designed;
  const delivery = deliveryPrice === null || deliveryPrice === undefined
    ? null
    : Math.max(0, Math.round(Number(deliveryPrice) || 0));
  return {
    qty: q,
    discount,
    unitBase,
    designSurcharge: surcharge,
    designedPieces: designed,
    unitFinal: unitBase + surcharge, // سعر قطعة مصممة واحدة (للعرض)
    subtotal,
    deliveryPrice: delivery,
    grandTotal: delivery === null ? null : subtotal + delivery,
  };
}
