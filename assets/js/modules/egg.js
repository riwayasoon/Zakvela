/* البيضة المخفية: ضغطة مطولة على علامة ZV. تُحمَّل كسولاً عند أول تفاعل
   مع العلامة (انظر catalog.js) فلا تثقل التحميل الأول. */
import { CatalogEvents, onCatalogEvent } from './events.js?v=65af0e83';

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

    const emojis = ['✦', '◆', '✧', '▣', '◌', '✦', '◆'];
    const rect = mark.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    emojis.forEach((em, i) => {
      const el = document.createElement('div');
      el.className = 'egg-star';
      el.textContent = em;
      const angle = (i / emojis.length) * 2 * Math.PI;
      const dist = 60 + Math.random() * 40;
      el.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
      el.style.setProperty('--ty', Math.sin(angle) * dist + 'px');
      el.style.left = cx + 'px';
      el.style.top  = cy + 'px';
      el.style.animationDelay = (i * 0.05) + 's';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 3000);
    });

    setTimeout(() => {
      eggOverlay.classList.add('show');
      document.body.style.overflow = 'hidden';
    }, 200);
  }

  function closeEgg() {
    eggOverlay.classList.remove('show');
    document.body.style.overflow = '';
    triggered = false;
  }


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
