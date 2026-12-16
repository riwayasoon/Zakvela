/* التوصيل: مشغّلا الولاية/المنطقة، أسعار التوصيل، ووضع التوصيل (منزل/مكتب).
   ولاية بلا مكتب (desk:null — العاصمة): منزل فقط؛ يُخفى عمود المكتب ويُعطَّل
   ويُجبر الوضع على المنزل بسعره الظاهر، فلا مبلغ مخفي ولا وسم خاطئ. */
import { DZ_REGIONS, DELIVERY_PRICES } from './data.js?v=9fdce729';
import { state } from './state.js?v=9f42800c';
import { CatalogEvents, emitCatalogEvent } from './events.js?v=e868ce64';

const $ = id => document.getElementById(id);

export function createDelivery({ ui, openSheet, overlay }) {
/* ── WILAYA TRIGGER ── */
const wilayaTrigger = $('wilayaTrigger');
const wilayaTriggerText = $('wilayaTriggerText');
const wilayaItems = Object.keys(DZ_REGIONS);

wilayaTrigger.addEventListener('click', () => {
  openSheet('wilaya', 'اختر الولاية', wilayaItems, ui.fWilaya.value, (val) => {
    ui.fWilaya.value = val;
    wilayaTriggerText.textContent = val;
    wilayaTriggerText.classList.remove('placeholder');
    wilayaTrigger.classList.remove('open');
    updateRegions(val);
  });
  wilayaTrigger.classList.add('open');
});
wilayaTrigger.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); wilayaTrigger.click(); }
});

/* ── REGION TRIGGER ── */
const regionTrigger = $('regionTrigger');
const regionTriggerText = $('regionTriggerText');

regionTrigger.addEventListener('click', () => {
  if (regionTrigger.classList.contains('disabled')) return;
  const wilaya = ui.fWilaya.value;
  const items = DZ_REGIONS[wilaya] || [];
  openSheet('region', 'اختر المنطقة', items, ui.fRegion.value, (val) => {
    ui.fRegion.value = val;
    regionTriggerText.textContent = val;
    regionTriggerText.classList.remove('placeholder');
    regionTrigger.classList.remove('open');
  });
  regionTrigger.classList.add('open');
});
regionTrigger.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); regionTrigger.click(); }
});

// Remove open class when sheet closes
overlay.addEventListener('transitionend', () => {
  if (!overlay.classList.contains('show')) {
    wilayaTrigger.classList.remove('open');
    regionTrigger.classList.remove('open');
  }
});

/* ── DELIVERY PRICES ── */
// أسعار التوصيل بالدينار الجزائري حسب الولاية (2025)
// home: توصيل للمنزل | desk: توصيل لمكتب (null = غير متوفر) | tier/label: فئة
// التسمية المعروضة من حقل label في الجدول نفسه (مصدر واحد متسق مع الخلفية)،
// والخريطة احتياط فقط بنفس ألفاظ الجدول.
const TIER_LABELS = {
  proche: 'مجاور',
  moyen:  'وسط كبير',
  loin:   'بعيد',
  sud:    'جنوب كبير',
};

const homeDeliveryCol = $('deliveryAmountHome')?.closest('.home-col');
const deskDeliveryCol = $('deliveryAmountDesk')?.closest('.desk-col');

function deskAvailable(wilaya = ui.fWilaya?.value || '') {
  const info = DELIVERY_PRICES[wilaya];
  return !!info && info.desk !== null && info.desk !== undefined;
}

function isValidRegion(wilaya, region) {
  return !!region && Array.isArray(DZ_REGIONS[wilaya]) && DZ_REGIONS[wilaya].includes(region);
}

function getSelectedDeliveryPrice() {
  const wilaya = ui.fWilaya?.value || '';
  const info = DELIVERY_PRICES[wilaya];
  if (!info) return null;
  if (state.deliveryMode === 'home') return info.home ?? null;
  // لا رجوع صامت لسعر المنزل باسم «مكتب»: بلا مكتب لا سعر مكتب
  return info.desk ?? null;
}

function emitDeliveryPrice() {
  emitCatalogEvent(CatalogEvents.DELIVERY_PRICE_CHANGED, {
    deliveryPrice: getSelectedDeliveryPrice(),
  });
}

function refreshRegionAvailability() {
  const wilaya = ui.fWilaya?.value || '';
  // إجبار المنزل متى غاب المكتب (العاصمة) — قبل أي عرض/حساب
  if (wilaya && !deskAvailable(wilaya)) state.deliveryMode = 'home';
  const canUseRegion = state.deliveryMode === 'home' && !!wilaya;
  const deskOk = !wilaya || deskAvailable(wilaya);

  if (homeDeliveryCol) {
    homeDeliveryCol.classList.toggle('selected', state.deliveryMode === 'home');
    homeDeliveryCol.classList.remove('unavailable');
    homeDeliveryCol.setAttribute('aria-pressed', state.deliveryMode === 'home' ? 'true' : 'false');
    homeDeliveryCol.setAttribute('role', 'button');
    homeDeliveryCol.tabIndex = 0;
  }

  if (deskDeliveryCol) {
    deskDeliveryCol.classList.toggle('selected', deskOk && state.deliveryMode === 'desk');
    deskDeliveryCol.classList.toggle('unavailable', !deskOk);
    deskDeliveryCol.style.display = deskOk ? '' : 'none';
    deskDeliveryCol.setAttribute('aria-pressed', deskOk && state.deliveryMode === 'desk' ? 'true' : 'false');
    deskDeliveryCol.setAttribute('aria-disabled', deskOk ? 'false' : 'true');
    deskDeliveryCol.setAttribute('role', 'button');
    deskDeliveryCol.tabIndex = deskOk ? 0 : -1;
  }

  emitDeliveryPrice();

  if (!regionTrigger || !regionTriggerText || !ui.regionAnim) return;

  if (canUseRegion) {
    ui.regionAnim.classList.add('show');
    regionTrigger.classList.remove('disabled');
    regionTriggerText.classList.toggle('placeholder', !ui.fRegion.value);
    regionTriggerText.textContent = ui.fRegion.value || 'اختر المنطقة...';
  } else {
    ui.regionAnim.classList.remove('show');
    regionTrigger.classList.add('disabled');
    if (ui.fRegion) ui.fRegion.value = '';
    regionTriggerText.classList.add('placeholder');
    regionTriggerText.textContent = state.deliveryMode === 'desk'
      ? 'اختر المنطقة...'
      : 'اختر الولاية أولاً...';
  }
}

function setDeliveryMode(mode) {
  const wilaya = ui.fWilaya?.value || '';
  // طلب مكتب لولاية بلا مكتب يُرفض صراحة بالبقاء على المنزل
  state.deliveryMode = mode === 'home' || (wilaya && !deskAvailable(wilaya)) ? 'home' : 'desk';
  refreshRegionAvailability();
}

if (homeDeliveryCol) {
  homeDeliveryCol.addEventListener('click', () => setDeliveryMode('home'));
  homeDeliveryCol.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setDeliveryMode('home');
    }
  });
}

if (deskDeliveryCol) {
  deskDeliveryCol.addEventListener('click', () => setDeliveryMode('desk'));
  deskDeliveryCol.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setDeliveryMode('desk');
    }
  });
}

function updateRegions(wilaya) {
  ui.fRegion.value = '';
  regionTriggerText.classList.add('placeholder');
  regionTriggerText.textContent = 'اختر المنطقة...';

  if (wilaya && DZ_REGIONS[wilaya]) {
    showDeliveryPrice(wilaya);
  } else {
    hideDeliveryPrice();
  }

  refreshRegionAvailability();
}

function showDeliveryPrice(wilaya) {
  const info = DELIVERY_PRICES[wilaya];
  const card    = $('deliveryReveal');
  const homeEl  = $('deliveryAmountHome');
  const deskEl  = $('deliveryAmountDesk');
  const nameEl  = $('deliveryWilayaName');
  const tierEl  = $('deliveryTier');
  if (!card) return;

  const shortName = wilaya.split(' - ')[1] || wilaya;

  // إخفاء مؤقت للأرقام
  [homeEl, deskEl].forEach(el => {
    if (el) { el.style.transform = 'translateY(-7px)'; el.style.opacity = '0'; }
  });

  setTimeout(() => {
    if (nameEl) nameEl.textContent = shortName;

    if (info) {
      if (homeEl) homeEl.textContent = info.home.toLocaleString('ar-DZ');
      // مكتب stop desk — العاصمة بلا مكتب: العمود مخفي معطّل (refreshRegionAvailability)
      if (deskEl) {
        deskEl.textContent = info.desk ? info.desk.toLocaleString('ar-DZ') : '—';
      }
      if (tierEl) {
        const label = info.label || TIER_LABELS[info.tier] || '';
        tierEl.textContent = label;
        tierEl.className   = 'delivery-tier ' + (info.tier || '');
        tierEl.style.display = label ? 'inline-flex' : 'none';
      }
    } else {
      if (homeEl) homeEl.textContent = '—';
      if (deskEl) deskEl.textContent = '—';
      if (tierEl) tierEl.style.display = 'none';
    }

    [homeEl, deskEl].forEach(el => {
      if (el) {
        el.style.transition = 'transform .35s cubic-bezier(.22,1,.36,1), opacity .28s ease';
        el.style.transform  = 'translateY(0)';
        el.style.opacity    = '1';
      }
    });
  }, 140);

  card.classList.add('show');
}

function hideDeliveryPrice() {
  const card = $('deliveryReveal');
  if (card) card.classList.remove('show');
  emitDeliveryPrice();
}

  return {
    updateRegions, refreshRegionAvailability, setDeliveryMode,
    hideDeliveryPrice, getSelectedDeliveryPrice, deskAvailable, isValidRegion,
    wilayaTrigger, wilayaTriggerText, regionTrigger, regionTriggerText,
  };
}
