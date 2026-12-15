/* حسابات تسعير نقية — مطابقة لمنطق خادم الطلبات. */
export const BASE_PRICE = 2400;
export const BASE_PRICE_OLD = 3000;
const PRICE_STEP = 20;

export function getDiscountByQty(qty) {
  const discountTable = { 1: 0, 2: 5, 3: 8, 4: 10, 5: 12, 6: 13, 7: 14 };
  if (qty >= 7) return 15;
  return discountTable[qty] ?? 0;
}

export function roundPrice(value) {
  return Math.round(value / PRICE_STEP) * PRICE_STEP;
}
