/* شبكة الطلبات: نقاط النهاية واستطلاع حالة الطلب. */
export const ORDER_API = 'https://botzakvela.zakvela.workers.dev/order';
export const ORDER_STATUS_API = 'https://botzakvela.zakvela.workers.dev/order/status';
export const SOFT_WAIT_MS = 12000;
export const HARD_TIMEOUT_MS = 25000;
const STATUS_POLL_INTERVAL_MS = 2000;
const STATUS_POLL_TRIES = 10;

export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function fetchOrderStatus(orderId) {
  const url = `${ORDER_STATUS_API}/${encodeURIComponent(orderId)}`;
  try {
    const res = await fetch(url, { method: 'GET', cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

export async function waitForOrderSettlement(orderId) {
  for (let i = 0; i < STATUS_POLL_TRIES; i++) {
    await sleep(STATUS_POLL_INTERVAL_MS);
    const data = await fetchOrderStatus(orderId);
    if (!data) continue;
    if (data.status === 'success') return { state: 'success', data };
    if (data.status === 'failed') return { state: 'failed', data };
  }
  return { state: 'timeout', data: null };
}
