/* عقد التواصل بين وحدات الكتالوج والاستوديو — بديل window globals.
   كل تواصل عابر للوحدات يمر هنا حصراً:
   - أحداث مسماة بثوابت (لا سلاسل حرة)، واسم غير معروف خطأ صريح لا صامت.
   - أحداث «حالة» (لون/رسوم تصميم) تحتفظ بآخر قيمة وتعيدها للمشترك المتأخر،
     فلا يهم ترتيب تحميل catalog.js وcatalog-studio.js.
   - واجهة الاستوديو تُسجَّل مرة واحدة عبر registerStudio، وطلبها قبل
     التسجيل يرمي خطأ واضحاً بدل ?. الصامتة التي كانت تخفي كسر الربط. */

export const CatalogEvents = Object.freeze({
  // { index: number } — تغيّر لون السلايدر الرئيسي (0 أبيض، 1 أسود)
  COLOR_CHANGED: 'catalog:color-changed',
  // { amount: number, breakdown: { text, image } } — رسوم تخصيص التصميم
  DESIGN_SURCHARGE: 'catalog:design-surcharge',
  // { hasImage: boolean } — قُبل رفع صورة التصميم أو حُذف (حدث صريح؛
  // كتابة خاصية value لا تغيّر سمتها فلا يراها MutationObserver)
  DESIGN_UPLOAD_CHANGED: 'catalog:design-upload-changed',
  // { designedPieces: number } — عدد القطع الحاملة للتصميم («نفس التصميم»)
  ITEMS_DESIGN_CHANGED: 'catalog:items-design-changed',
  // { deliveryPrice: number|null } — سعر التوصيل المختار حالياً
  DELIVERY_PRICE_CHANGED: 'catalog:delivery-price-changed',
  // {} — «طلب جديد»: مسح التصميم/الرسم/الرفع حتى لا يرثه الطلب التالي
  ORDER_RESET: 'catalog:order-reset',
  // {} — طلب إغلاق البيضة (Escape من ورقة الاختيار أو زر الإغلاق)
  EGG_CLOSE_REQUEST: 'catalog:egg-close-request',
});

const KNOWN_EVENTS = new Set(Object.values(CatalogEvents));
// أحداث حالة: تُعاد آخر قيمة لأي مشترك يسجل بعد الإرسال
const REPLAY_EVENTS = new Set([
  CatalogEvents.COLOR_CHANGED,
  CatalogEvents.DESIGN_SURCHARGE,
  CatalogEvents.DESIGN_UPLOAD_CHANGED,
  CatalogEvents.ITEMS_DESIGN_CHANGED,
  CatalogEvents.DELIVERY_PRICE_CHANGED,
]);

const listeners = new Map();
const lastValues = new Map();

function assertKnownEvent(event) {
  if (!KNOWN_EVENTS.has(event)) {
    throw new Error(`UNKNOWN_CATALOG_EVENT: ${event}`);
  }
}

export function onCatalogEvent(event, handler) {
  assertKnownEvent(event);
  if (typeof handler !== 'function') {
    throw new Error(`CATALOG_EVENT_HANDLER_NOT_FUNCTION: ${event}`);
  }
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(handler);
  if (REPLAY_EVENTS.has(event) && lastValues.has(event)) {
    handler(lastValues.get(event));
  }
  return () => listeners.get(event)?.delete(handler);
}

export function emitCatalogEvent(event, detail = {}) {
  assertKnownEvent(event);
  if (REPLAY_EVENTS.has(event)) lastValues.set(event, detail);
  const set = listeners.get(event);
  if (!set) return;
  for (const handler of [...set]) handler(detail);
}

/* ── واجهة الاستوديو ──
   العقد: { designStatus(): {needsSave, isSaved},
            getTextDesignImage(force?): Promise<string|null> (يرمي عند فشل
              التصدير إن وُجد محتوى؛ null تعني لا محتوى فقط),
            exportDesignPNG(): Promise<string>,
            resetDesign(): void } */
let studioApi = null;

export function registerStudio(api) {
  const required = ['designStatus', 'getTextDesignImage', 'exportDesignPNG', 'resetDesign'];
  for (const name of required) {
    if (!api || typeof api[name] !== 'function') {
      throw new Error(`STUDIO_API_MISSING_METHOD: ${name}`);
    }
  }
  if (studioApi) throw new Error('STUDIO_ALREADY_REGISTERED');
  studioApi = Object.freeze({ ...api });
  return studioApi;
}

export function getStudio() {
  if (!studioApi) throw new Error('STUDIO_NOT_REGISTERED');
  return studioApi;
}
