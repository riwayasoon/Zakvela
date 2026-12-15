/* حالة الكتالوج المركزية: مصدر واحد لاختيارات الزبون الحالية.
   أي ميزة مستقبلية (منتجات، ألوان، خيارات) تقرأ وتكتب هنا بدل متغيرات متناثرة. */
export const state = {
  slide: 0,            // مؤشر اللون الحالي
  size: 0,             // مؤشر المقاس الحالي
  deliveryMode: 'desk',
  designSurcharge: 0,
  designBreakdown: { text: null, image: null },
};
