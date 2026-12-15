/* تنبيهات الواجهة. */
const $ = id => document.getElementById(id);

/* ── TOAST ── */
let _toastTimer = null;

export function showToast(sub, ttl = 'تنبيه', type = 'error') {
  const toast = $('luxToast');
  if (!toast) return;

  const ttlEl = $('toastTtl');
  const subEl = $('toastSub');
  const icoEl = $('toastIco');

  if (ttlEl) ttlEl.textContent = ttl;
  if (subEl) subEl.textContent = sub;
  if (icoEl) icoEl.textContent = type === 'ok' ? '✓' : type === 'warn' ? '!' : '✦';

  toast.className = `lux-toast t-${type}`;

  const bar = toast.querySelector('.toast-bar');
  if (bar) {
    bar.style.transition = 'none';
    bar.style.transform = 'scaleX(1)';
  }

  requestAnimationFrame(() => {
    toast.classList.add('show');
    if (bar) {
      requestAnimationFrame(() => {
        bar.style.transition = 'transform 4s linear';
        bar.style.transform = 'scaleX(0)';
      });
    }
  });

  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(hideToast, 4200);
}

export function hideToast() {
  const toast = $('luxToast');
  if (toast) toast.classList.remove('show');
  clearTimeout(_toastTimer);
  _toastTimer = null;
}

window.hideToast = hideToast;
