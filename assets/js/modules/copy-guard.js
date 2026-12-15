/* حماية النسخ/القص. */
const $ = id => document.getElementById(id);

(() => {
  let _copyToastTimer = null;
  let _lastToastAt = 0;

  const copyToast = $('copyToast');

  function hasSelection() {
    return !!window.getSelection?.()?.toString?.().trim();
  }

  function showCopyToast() {
    if (!copyToast) return;

    const bar = copyToast.querySelector('.copy-toast-bar');
    if (bar) {
      bar.style.transition = 'none';
      bar.style.transform = 'scaleX(1)';
    }

    copyToast.classList.remove('show');
    void copyToast.offsetWidth;
    copyToast.classList.add('show');

    if (bar) {
      requestAnimationFrame(() => {
        bar.style.transition = 'transform 3.2s linear';
        bar.style.transform = 'scaleX(0)';
      });
    }

    clearTimeout(_copyToastTimer);
    _copyToastTimer = setTimeout(() => {
      copyToast.classList.remove('show');
    }, 3400);
  }

  function showOnce() {
    const now = Date.now();
    if (now - _lastToastAt < 800) return;
    _lastToastAt = now;
    showCopyToast();
  }

  document.addEventListener('copy', e => {
    if (!hasSelection()) return;
    e.preventDefault();
    try { e.clipboardData?.setData('text/plain', ''); } catch {}
    showOnce();
  });

  document.addEventListener('cut', e => {
    if (!hasSelection()) return;
    e.preventDefault();
    try { e.clipboardData?.setData('text/plain', ''); } catch {}
    showOnce();
  });

  document.addEventListener('contextmenu', e => {
    if (!hasSelection()) return;
    e.preventDefault();
    showOnce();
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'x')) {
      if (!hasSelection()) return;
      e.preventDefault();
      showOnce();
    }
  });
})();
