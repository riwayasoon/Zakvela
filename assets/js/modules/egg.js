/* البيضة المخفية: ضغطة مطولة على علامة ZV. تُحمَّل كسولاً عند أول تفاعل
   مع العلامة (انظر catalog.js) فلا تثقل التحميل الأول. */
import { CatalogEvents, onCatalogEvent } from './events.js?v=e868ce64';

const $ = id => document.getElementById(id);

export function initEgg() {
  const mark        = $('brandMark');
  const brandLink   = $('brandLink');
  const ring        = $('markRing');
  const circle      = $('ringCircle');
  const eggOverlay  = $('eggOverlay');
  const HOLD_MS     = 1400;
  const CIRCUMFERENCE = 100; // pathLength على المستطيل المدوّر
  let startTime = 0, rafId = null, triggered = false;

  function startHold(e) {
    e.preventDefault();
    triggered = false;
    startTime = Date.now();
    ring.classList.add('charging');
    mark.classList.add('holding');

    function tick() {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(elapsed / HOLD_MS, 1);
      const dash = pct * CIRCUMFERENCE;
      circle.style.strokeDasharray = `${dash} ${CIRCUMFERENCE}`;
      mark.style.setProperty('--hold', pct.toFixed(3));
      if (pct < 1) rafId = requestAnimationFrame(tick);
      else triggerEgg();
    }

    rafId = requestAnimationFrame(tick);
  }

  function cancelHold() {
    if (triggered) return;
    cancelAnimationFrame(rafId);
    ring.classList.remove('charging');
    mark.classList.remove('holding');
    circle.style.strokeDasharray = '0 100';
    mark.style.setProperty('--hold', '0');
  }

  function triggerEgg() {
    triggered = true;
    ring.classList.remove('charging');
    mark.classList.remove('holding');
    circle.style.strokeDasharray = '0 100';
    mark.style.setProperty('--hold', '0');
    eggOverlay.classList.add('show');
    eggOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    eggOverlay.querySelector('.egg-card')?.focus({ preventScroll: true });
  }

  function closeEgg() {
    if (!eggOverlay.classList.contains('show')) return;
    eggOverlay.classList.remove('show');
    eggOverlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    triggered = false;
    mark.focus?.({ preventScroll: true });
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeEgg();
  });

  // نقرة على العلامة لا تفعل شيئاً: الفتح بالضغط المطول فقط،
  // ونص العلامة بجانبها يبقى رابط الرئيسية.
  mark.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
  brandLink.addEventListener('click', e => {
    if (triggered) e.preventDefault();
  });

  mark.addEventListener('pointerdown', startHold);
  window.addEventListener('pointerup', cancelHold);
  window.addEventListener('pointercancel', cancelHold);
  mark.addEventListener('pointerleave', cancelHold);
  mark.addEventListener('contextmenu', e => e.preventDefault());

  // الإغلاق من الخارج (Escape/زر) عبر عقد الأحداث لا window.closeEgg
  onCatalogEvent(CatalogEvents.EGG_CLOSE_REQUEST, closeEgg);

  return { closeEgg, startHold, cancelHold };
}
