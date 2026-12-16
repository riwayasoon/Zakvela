/* حالة الكتالوج المركزية: مصدر واحد لاختيارات الزبون الحالية.
   أي ميزة مستقبلية (منتجات، ألوان، خيارات) تقرأ وتكتب هنا بدل متغيرات متناثرة.

   الكتابة المباشرة (state.slide = …) باقية كما هي عند المستدعين، لكن كل
   حقل له مُثبِّت يتحقق ويقصّ القيمة: قيمة فاسدة من أي وحدة لا تنتشر
   صامتاً إلى السعر/الطلب. المؤشرات (slide/size) تبقى لأن فيزياء
   الكاروسيل تعمل بها، وبجانبها معرّفات مشتقة colorId/sizeId لمن يحتاج
   هوية لا موضعاً — تُشتق من المؤشر فلا يمكن أن تنحرف عنه. */
export const COLOR_IDS = ['white', 'black'];
export const SIZE_IDS = ['M', 'L', 'XL', 'XXL'];

const backing = {
  slide: 0,            // مؤشر اللون الحالي
  size: 0,             // مؤشر المقاس الحالي
  deliveryMode: 'desk',
  designSurcharge: 0,
  designBreakdown: { text: null, image: null },
  designedPieces: 1,   // القطع الحاملة للتصميم فعلاً (الأولى + «نفس التصميم»)
  deliveryPrice: null, // سعر التوصيل المختار حالياً، null قبل اختيار الولاية
};

const clampIndex = (value, length, fallback) => {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(length - 1, Math.max(0, n)) : fallback;
};
const nonNegativeInt = (value, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.max(0, n) : fallback;
};

export const state = {};
Object.defineProperties(state, {
  slide: {
    enumerable: true,
    get: () => backing.slide,
    set: v => { backing.slide = clampIndex(v, COLOR_IDS.length, backing.slide); },
  },
  size: {
    enumerable: true,
    get: () => backing.size,
    set: v => { backing.size = clampIndex(v, SIZE_IDS.length, backing.size); },
  },
  // معرّفات مشتقة من المؤشرات — قراءة فقط، لا مصدر ثانٍ للحقيقة
  colorId: { enumerable: true, get: () => COLOR_IDS[backing.slide] },
  sizeId: { enumerable: true, get: () => SIZE_IDS[backing.size] },
  deliveryMode: {
    enumerable: true,
    get: () => backing.deliveryMode,
    set: v => { if (v === 'home' || v === 'desk') backing.deliveryMode = v; },
  },
  designSurcharge: {
    enumerable: true,
    get: () => backing.designSurcharge,
    set: v => { backing.designSurcharge = nonNegativeInt(v, backing.designSurcharge); },
  },
  designBreakdown: {
    enumerable: true,
    get: () => backing.designBreakdown,
    set: v => {
      backing.designBreakdown = v && typeof v === 'object'
        ? { text: v.text ?? null, image: v.image ?? null }
        : { text: null, image: null };
    },
  },
  designedPieces: {
    enumerable: true,
    get: () => backing.designedPieces,
    set: v => { backing.designedPieces = Math.max(1, nonNegativeInt(v, backing.designedPieces)); },
  },
  deliveryPrice: {
    enumerable: true,
    get: () => backing.deliveryPrice,
    set: v => {
      backing.deliveryPrice = v === null || v === undefined
        ? null
        : nonNegativeInt(v, backing.deliveryPrice);
    },
  },
});
