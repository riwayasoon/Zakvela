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
  const HOLD_MS     = 3000;
  const CIRCUMFERENCE = 2 * Math.PI * 22;
  let startTime = 0, rafId = null, triggered = false;

  function startHold(e) {
    e.preventDefault();
    triggered = false;
    startTime = Date.now();
    ring.classList.add('charging');

    function tick() {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(elapsed / HOLD_MS, 1);
      const dash = pct * CIRCUMFERENCE;
      circle.style.strokeDasharray = `${dash} ${CIRCUMFERENCE}`;
      if (pct < 1) rafId = requestAnimationFrame(tick);
      else triggerEgg();
    }

    rafId = requestAnimationFrame(tick);
  }

  function cancelHold() {
    if (triggered) return;
    cancelAnimationFrame(rafId);
    ring.classList.remove('charging');
    circle.style.strokeDasharray = '0 200';
  }

  function triggerEgg() {
    triggered = true;
    ring.classList.remove('charging');
    circle.style.strokeDasharray = '0 200';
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

  brandLink.addEventListener('click', e => {
    if (triggered) e.preventDefault();
  });

  mark.addEventListener('mousedown', startHold);
  window.addEventListener('mouseup', cancelHold);
  mark.addEventListener('touchstart', startHold, { passive: false });
  window.addEventListener('touchcancel', cancelHold);

  // الإغلاق من الخارج (Escape/زر) عبر عقد الأحداث لا window.closeEgg
  onCatalogEvent(CatalogEvents.EGG_CLOSE_REQUEST, closeEgg);

  return { closeEgg, startHold, cancelHold };
}
