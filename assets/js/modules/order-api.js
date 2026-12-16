/* شبكة الطلبات: نقاط النهاية واستطلاع حالة الطلب.
   قاعدة العقد: جسم الرد يُقرأ دائماً مهما كان رمز HTTP — الفشل النهائي
   يصل بـ502 مع {status:'failed'}، ورمي الرد قبل قراءته كان يجعل حالة
   الفشل مستحيلة الوصول ويحوّلها إلى «مهلة» مضللة. */
export const ORDER_API = 'https://botzakvela.zakvela.workers.dev/order';
export const ORDER_STATUS_API = 'https://botzakvela.zakvela.workers.dev/order/status';
export const SOFT_WAIT_MS = 12000;
export const HARD_TIMEOUT_MS = 25000;
export const STATUS_FETCH_TIMEOUT_MS = 8000;
/* استطلاع بتراجع متدرج يغطي ~60 ثانية: اتساق KV التقريبي قد يؤخر ظهور
   السجل، فالاستسلام بعد 20 ثانية كان يعلن مهلة كاذبة لطلبات ناجحة.
   التراجع يقلل الطلبات بدل إيقاع ثابت سريع طوال المدة. */
export const STATUS_POLL_DELAYS_MS = [1000, 2000, 3000, 5000, 8000, 10000, 10000, 10000, 10000];

export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/* fetch بمهلة صريحة دائماً: طلب معلّق لا يعلّق القفل والزر بلا نهاية. */
export async function fetchWithTimeout(url, options = {}, timeoutMs = STATUS_FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/* يرجع { httpStatus, data } — data جسم JSON مهما كان الرمز، أو null إن
   تعذّرت القراءة/الشبكة. لا يرمي أبداً. */
export async function fetchOrderStatus(orderId) {
  const url = `${ORDER_STATUS_API}/${encodeURIComponent(orderId)}`;
  try {
    const res = await fetchWithTimeout(url, { method: 'GET', cache: 'no-store' });
    const data = await res.json().catch(() => null);
    return { httpStatus: res.status, data };
  } catch {
    return { httpStatus: 0, data: null };
  }
}

/* يستطلع حتى حالة نهائية أو استنفاد التراجع.
   onWaiting(elapsedMs) يُستدعى عند كل محاولة غير نهائية لعرض «جارٍ التأكيد».
   404/unknown ليست نهائية: قد يكون السجل لم ينتشر بعد في KV. */
export async function waitForOrderSettlement(orderId, { onWaiting } = {}) {
  const startedAt = Date.now();
  for (const delay of STATUS_POLL_DELAYS_MS) {
    await sleep(delay);
    const { httpStatus, data } = await fetchOrderStatus(orderId);
    if (data?.status === 'success') return { state: 'success', data, httpStatus };
    if (data?.status === 'failed') return { state: 'failed', data, httpStatus };
    if (onWaiting) onWaiting(Date.now() - startedAt);
  }
  return { state: 'timeout', data: null, httpStatus: 0 };
}
