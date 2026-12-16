/* التوصيل: مشغّلا الولاية/المنطقة، أسعار التوصيل، ووضع التوصيل (منزل/مكتب). */
import { DZ_REGIONS, DELIVERY_PRICES } from './data.js?v=6f1bd7cb';
import { state } from './state.js?v=96355c04';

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

function updateRegions(wilaya) {
  ui.fRegion.value = '';
  regionTriggerText.classList.add('placeholder');

  if (wilaya && DZ_REGIONS[wilaya]) {
    showDeliveryPrice(wilaya);
  } else {
    hideDeliveryPrice();
  }

  refreshRegionAvailability();
}

/* ── DELIVERY PRICES ── */
// أسعار التوصيل بالدينار الجزائري حسب الولاية (2025)
// home: توصيل للمنزل | desk: توصيل لمكتب | tier: proche/moyen/loin

const TIER_LABELS = {
  proche: 'قريب',
  moyen:  'متوسط',
  loin:   'بعيد',
  sud:    'جنوب',
};


const homeDeliveryCol = $('deliveryAmountHome')?.closest('.home-col');
const deskDeliveryCol = $('deliveryAmountDesk')?.closest('.desk-col');

function refreshRegionAvailability() {
  const wilaya = ui.fWilaya?.value || '';
  const canUseRegion = state.deliveryMode === 'home' && !!wilaya;

  if (homeDeliveryCol) {
    homeDeliveryCol.classList.toggle('selected', state.deliveryMode === 'home');
    homeDeliveryCol.classList.remove('unavailable');
    homeDeliveryCol.setAttribute('aria-pressed', state.deliveryMode === 'home' ? 'true' : 'false');
    homeDeliveryCol.setAttribute('role', 'button');
    homeDeliveryCol.tabIndex = 0;
  }

  if (deskDeliveryCol) {
    deskDeliveryCol.classList.toggle('selected', state.deliveryMode === 'desk');
    deskDeliveryCol.classList.remove('unavailable');
    deskDeliveryCol.setAttribute('aria-pressed', state.deliveryMode === 'desk' ? 'true' : 'false');
    deskDeliveryCol.setAttribute('role', 'button');
    deskDeliveryCol.tabIndex = 0;
  }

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
  state.deliveryMode = mode === 'home' ? 'home' : 'desk';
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
      // مكتب stop desk — بعض الولايات لا تتوفر
      if (deskEl) {
        deskEl.textContent = info.desk ? info.desk.toLocaleString('ar-DZ') : '—';
        const deskCol = deskEl.closest('.desk-col');
        if (deskCol) deskCol.style.opacity = info.desk ? '1' : '.38';
      }
      if (tierEl) {
        tierEl.textContent = TIER_LABELS[info.tier] || '';
        tierEl.className   = 'delivery-tier ' + info.tier;
        tierEl.style.display = 'inline-flex';
      }
    } else {
      // ولاية غير موجودة في الجدول — أسعار افتراضية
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
}

function getSelectedDeliveryPrice() {
  const wilaya = ui.fWilaya?.value || '';
  const info = DELIVERY_PRICES[wilaya];
  if (!info) return null;
  if (state.deliveryMode === 'home') return info.home ?? null;
  return info.desk ?? info.home ?? null;
}

  return {
    updateRegions, refreshRegionAvailability, setDeliveryMode,
    hideDeliveryPrice, getSelectedDeliveryPrice,
    wilayaTrigger, wilayaTriggerText, regionTrigger, regionTriggerText,
  };
}
