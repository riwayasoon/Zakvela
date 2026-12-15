(() => {
'use strict';

const ORDER_API = "https://botzakvela.onrender.com/order";
const ORDER_STATUS_API = "https://botzakvela.onrender.com/order/status";
const SOFT_WAIT_MS = 12000;
const HARD_TIMEOUT_MS = 25000;
const STATUS_POLL_INTERVAL_MS = 2000;
const STATUS_POLL_TRIES = 10;
const ORDER_ID_KEY = 'zakvela_order_id_v1';
const COLORS = ['أبيض','أسود'];
const DOTS   = ['white','black'];
const SIZES  = ['M','L','XL','XXL'];
const SIZE_STEP = 150;
const BASE_PRICE = 2400;  // سعر القطعة الأصلي دج
const BASE_PRICE_OLD = 3000; // سعر قبل التخفيض

const $ = id => document.getElementById(id);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const wrapIndex = (i, l) => ((i % l) + l) % l;

const ui = {
  slides: Array.from(document.querySelectorAll('.slide')),
  thumbs: Array.from(document.querySelectorAll('.thumb')),
  wrap:       $('sliderWrap'),
  thumbRow:   $('thumbRow'),
  carousel:   $('sizeCarousel'),
  fColor:     $('fColor'),
  sumColor:   $('sumColor'),
  sumDot:     $('sumDot'),
  sizeCurrent:$('sizeCurrent'),
  sumSize:    $('sumSize'),
  fQty:       $('fQty'),
  qtyNum:     $('qtyNum'),
  formWrap:   $('formWrap'),
  successMsg: $('successMsg'),
  submitBtn:  document.querySelector('.submit-btn'),
  fName:      $('fName'),
  fPhone:     $('fPhone'),
  fWilaya:    $('fWilaya'),
  fRegion:    $('fRegion'),
  regionAnim: $('regionAnim'),
  fNotes:     $('fNotes'),
  priceAmount:    $('priceAmount'),
  priceOld:       $('priceOld'),
  priceBadge:     $('priceBadge'),
  priceLabelUnit: $('priceLabelUnit'),
  priceTotalLine: $('priceTotalLine'),
};


/* ══════════════════════════════════════
   LUXURY BOTTOM-SHEET SELECT SYSTEM
══════════════════════════════════════ */
let sheetOpen = false;
let sheetMode = null; // 'wilaya' | 'region'
let sheetOnSelect = null;

const overlay  = $('luxSheetOverlay');
const sheet    = $('luxSheet');
const sheetTitleEl = $('luxSheetTitle');
const sheetSearch  = $('luxSheetSearch');
const sheetList    = $('luxSheetList');

function openSheet(mode, title, items, selectedValue, onSelect) {
  sheetMode    = mode;
  sheetOnSelect = onSelect;
  sheetTitleEl.textContent = title;
  sheetSearch.value = '';
  renderSheetItems(items, selectedValue);
  overlay.classList.add('show');
  sheetOpen = true;
  document.body.style.overflow = 'hidden';
  setTimeout(() => sheetSearch.focus(), 400);
  // Store items for search
  overlay._items    = items;
  overlay._selected = selectedValue;
}

function closeSheet() {
  overlay.classList.remove('show');
  sheetOpen = false;
  document.body.style.overflow = '';
  sheetSearch.value = '';
}

function renderSheetItems(items, selectedValue, filterText) {
  const filtered = filterText
    ? items.filter(it => it.toLowerCase().includes(filterText.toLowerCase()))
    : items;

  sheetList.innerHTML = '';
  if (!filtered.length) {
    sheetList.innerHTML = '<div class="lux-sheet-empty">لا توجد نتائج</div>';
    return;
  }
  filtered.forEach(item => {
    const row = document.createElement('div');
    row.className = 'lux-sheet-item' + (item === selectedValue ? ' selected' : '');
    const label = document.createElement('span');
    label.className = 'lux-sheet-item-label';
    label.textContent = item;
    const check = document.createElement('div');
    check.className = 'lux-sheet-check';
    const dot = document.createElement('div');
    dot.className = 'lux-sheet-check-dot';
    check.appendChild(dot);
    row.append(label, check);
    row.addEventListener('click', () => {
      // Update selected in list
      sheetList.querySelectorAll('.lux-sheet-item').forEach(r => r.classList.remove('selected'));
      row.classList.add('selected');
      overlay._selected = item;
      if (sheetOnSelect) sheetOnSelect(item);
      setTimeout(closeSheet, 180);
    });
    sheetList.appendChild(row);
  });
  // Scroll to selected
  const sel = sheetList.querySelector('.selected');
  if (sel) sel.scrollIntoView({ block: 'center' });
}

// Search filter — handled in INIT with clear button wiring

// Close on overlay bg tap
overlay.addEventListener('click', e => {
  if (e.target === overlay) closeSheet();
});

// Escape key
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (sheetOpen) closeSheet();
    else closeEgg();
  }
});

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
window.updateRegions = updateRegions;

/* ── DELIVERY PRICES ── */
// أسعار التوصيل بالدينار الجزائري حسب الولاية (2025)
/* ── DELIVERY PRICES ── */
// home: توصيل للمنزل | desk: توصيل لمكتب | tier: proche/moyen/loin

const TIER_LABELS = {
  proche: 'قريب',
  moyen:  'متوسط',
  loin:   'بعيد',
  sud:    'جنوب',
};

let deliveryMode = 'desk';

const homeDeliveryCol = $('deliveryAmountHome')?.closest('.home-col');
const deskDeliveryCol = $('deliveryAmountDesk')?.closest('.desk-col');

function refreshRegionAvailability() {
  const wilaya = ui.fWilaya?.value || '';
  const canUseRegion = deliveryMode === 'home' && !!wilaya;

  if (homeDeliveryCol) {
    homeDeliveryCol.classList.toggle('selected', deliveryMode === 'home');
    homeDeliveryCol.classList.remove('unavailable');
    homeDeliveryCol.setAttribute('aria-pressed', deliveryMode === 'home' ? 'true' : 'false');
    homeDeliveryCol.setAttribute('role', 'button');
    homeDeliveryCol.tabIndex = 0;
  }

  if (deskDeliveryCol) {
    deskDeliveryCol.classList.toggle('selected', deliveryMode === 'desk');
    deskDeliveryCol.classList.remove('unavailable');
    deskDeliveryCol.setAttribute('aria-pressed', deliveryMode === 'desk' ? 'true' : 'false');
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
    regionTriggerText.textContent = deliveryMode === 'desk'
      ? 'اختر المنطقة...'
      : 'اختر الولاية أولاً...';
  }
}

function setDeliveryMode(mode) {
  deliveryMode = mode === 'home' ? 'home' : 'desk';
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

/* ── TOAST ── */
let _toastTimer = null;

function showToast(sub, ttl = 'تنبيه', type = 'error') {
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

function hideToast() {
  const toast = $('luxToast');
  if (toast) toast.classList.remove('show');
  clearTimeout(_toastTimer);
  _toastTimer = null;
}

window.hideToast = hideToast;
window.showToast = showToast;


/* ── ORDER ID ── */
let submitLock = false;

function makeFallbackUuid() {
  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function generateOrderId() {
  try {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
  } catch (_) {}
  return makeFallbackUuid();
}

function ensureOrderId() {
  let id = '';
  try {
    id = sessionStorage.getItem(ORDER_ID_KEY) || '';
  } catch (_) {
    id = '';
  }

  if (!id) {
    id = generateOrderId();
    try {
      sessionStorage.setItem(ORDER_ID_KEY, id);
    } catch (_) {}
  }

  return id;
}

function clearOrderId() {
  try {
    sessionStorage.removeItem(ORDER_ID_KEY);
  } catch (_) {}
}

function newOrderId() {
  clearOrderId();
  return ensureOrderId();
}

ensureOrderId();


/* ── COPY / CUT GUARD ── */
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
    try { e.clipboardData?.setData('text/plain', ''); } catch (_) {}
    showOnce();
  });

  document.addEventListener('cut', e => {
    if (!hasSelection()) return;
    e.preventDefault();
    try { e.clipboardData?.setData('text/plain', ''); } catch (_) {}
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


/* ── NETWORK HELPERS ── */
function createFetchTimeout(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);

  return {
    controller,
    timer,
    clear() {
      clearTimeout(timer);
    }
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchOrderStatus(orderId) {
  const url = `${ORDER_STATUS_API}/${encodeURIComponent(orderId)}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store'
    });

    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch (_) {
    return null;
  }
}

async function waitForOrderSettlement(orderId) {
  for (let i = 0; i < STATUS_POLL_TRIES; i++) {
    await sleep(STATUS_POLL_INTERVAL_MS);
    const data = await fetchOrderStatus(orderId);
    if (!data) continue;

    if (data.status === 'success') return { state: 'success', data };
    if (data.status === 'failed') return { state: 'failed', data };
  }

  return { state: 'timeout', data: null };
}

function showSuccessUI() {
  zvSound.stopWaterLoop();
  zvSound.playWaveCrash();
  if (ui.formWrap) ui.formWrap.style.display = 'none';
  if (ui.successMsg) ui.successMsg.classList.add('show');
  showToast('تم استلام الطلب بنجاح.', 'تم الإرسال', 'ok');
}

function showFailedUI() {
  showToast('تعذر تأكيد الطلب من الخادم.', 'فشل التأكيد', 'error');
}

function showTimeoutUI() {
  showToast('انتهت مهلة الطلب ولم يصل تأكيد الاستلام.', 'انتهت المهلة', 'warn');
}

async function resolveAfterUncertainOutcome(orderId) {
  const result = await waitForOrderSettlement(orderId);

  if (result.state === 'success') {
    clearOrderId();
    showSuccessUI();
    return true;
  }

  if (result.state === 'failed') {
    showFailedUI();
    return false;
  }

  showTimeoutUI();
  return false;
}


/* ── COLOR / SIZE STATE ── */
let currentSlide = 0;
let currentSize = 0;

function updateColorState(index) {
  const color = COLORS[index] ?? COLORS[0];
  const dot = DOTS[index] ?? DOTS[0];

  if (ui.fColor) ui.fColor.value = color;
  if (ui.sumColor) ui.sumColor.textContent = color;
  if (ui.sumDot) ui.sumDot.className = `sum-dot ${dot}`;

  if (window.syncDesignMockup) window.syncDesignMockup(index);
}

function updateSizeState(index) {
  const size = SIZES[index] ?? SIZES[0];

  if (ui.sizeCurrent) ui.sizeCurrent.textContent = size;
  if (ui.sumSize) ui.sumSize.textContent = size;
}

function wrapToArrayIndex(index, length) {
  return ((index % length) + length) % length;
}

/* ── SLIDER ── */
function showSlide(index, animate = true) {
  if (!ui.slides || !ui.slides.length) return;

  currentSlide = wrapToArrayIndex(index, ui.slides.length);

  for (let i = 0; i < ui.slides.length; i++) {
    const slide = ui.slides[i];
    const active = i === currentSlide;

    slide.style.transition = animate ? 'opacity .45s ease' : 'none';
    slide.style.opacity = active ? '1' : '0';
    slide.style.pointerEvents = active ? 'auto' : 'none';
  }

  if (ui.thumbs && ui.thumbs.length) {
    ui.thumbs.forEach((thumb, i) => {
      thumb.classList.toggle('active', i === currentSlide);
    });
  }

  updateColorState(currentSlide);
}

let lastInkTrigger = 0;

function triggerSlideInk(direction, toColor) {
  const now = performance.now();
  if (now - lastInkTrigger < 160) return;
  lastInkTrigger = now;

  const isWhite = toColor === 0;
  const fromRight = direction > 0;

  const originX = fromRight ? window.innerWidth + 40 : -40;
  const originY = window.innerHeight * 0.42;
  const baseSize = Math.hypot(window.innerWidth, window.innerHeight) * 2;

  const removeLater = (el, ms) => setTimeout(() => el.remove(), ms);

  const createFx = (styleText) => {
    const el = document.createElement('div');
    el.style.cssText = styleText;
    document.body.appendChild(el);
    return el;
  };

  const ink = createFx(`
    position: fixed;
    left: ${originX}px;
    top: ${originY}px;
    width: ${baseSize}px;
    height: ${baseSize}px;
    border-radius: 50%;
    pointer-events: none;
    z-index: 9998;
    transform: translate(-50%, -50%) scale(0);
    background: ${isWhite
      ? 'radial-gradient(circle, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.07) 36%, rgba(255,255,255,0.02) 58%, transparent 74%)'
      : 'radial-gradient(circle, rgba(0,0,0,0.24) 0%, rgba(20,20,20,0.12) 36%, rgba(0,0,0,0.04) 58%, transparent 74%)'};
    will-change: transform, opacity;
    filter: blur(0.2px);
  `);

  const ripple = createFx(`
    position: fixed;
    left: ${originX}px;
    top: ${originY}px;
    width: 0px;
    height: 0px;
    border-radius: 50%;
    pointer-events: none;
    z-index: 9999;
    transform: translate(-50%, -50%);
    border: 2.5px solid ${isWhite ? 'rgba(255,255,255,0.78)' : 'rgba(180,180,180,0.58)'};
    box-shadow: 0 0 ${isWhite ? '18px rgba(255,255,255,0.35)' : '14px rgba(150,150,150,0.28)'};
    will-change: transform, opacity, width, height;
  `);

  const ringCount = 4;
  for (let i = 0; i < ringCount; i++) {
    const ringAlpha = isWhite ? 0.5 - i * 0.1 : 0.38 - i * 0.08;
    const maxSize = 120 + i * 70;
    const delay = i * 80;

    const ring = createFx(`
      position: fixed;
      left: ${originX}px;
      top: ${originY}px;
      width: 0px;
      height: 0px;
      border-radius: 50%;
      pointer-events: none;
      z-index: 9999;
      transform: translate(-50%, -50%);
      border: 1.5px solid ${isWhite
        ? `rgba(255,255,255,${Math.max(ringAlpha, 0.12)})`
        : `rgba(160,160,160,${Math.max(ringAlpha, 0.1)})`};
      will-change: transform, opacity, width, height;
    `);

    ring.animate(
      [
        { width: '0px', height: '0px', opacity: 1, transform: 'translate(-50%, -50%) scale(0.85)' },
        { width: `${maxSize}px`, height: `${maxSize}px`, opacity: 0, transform: 'translate(-50%, -50%) scale(1)' }
      ],
      {
        duration: 700 + i * 60,
        delay,
        easing: 'cubic-bezier(0.1, 0.6, 0.4, 1)',
        fill: 'forwards'
      }
    );

    removeLater(ring, 950 + delay + i * 60);
  }

  const sparkCount = 7;
  for (let i = 0; i < sparkCount; i++) {
    const angle = (fromRight ? 160 : 20) + (i - sparkCount / 2) * 22;
    const rad = angle * Math.PI / 180;
    const dist = 40 + Math.random() * 55;
    const tx = Math.cos(rad) * dist;
    const ty = Math.sin(rad) * dist;
    const sz = 2.5 + Math.random() * 3.5;

    const spark = createFx(`
      position: fixed;
      left: ${originX}px;
      top: ${originY}px;
      width: ${sz}px;
      height: ${sz}px;
      border-radius: 50%;
      pointer-events: none;
      z-index: 9999;
      background: ${isWhite ? '#fff' : '#aaa'};
      box-shadow: 0 0 ${sz * 2}px ${isWhite ? 'rgba(255,255,255,0.78)' : 'rgba(180,180,180,0.55)'};
      will-change: transform, opacity;
      transform: translate(-50%, -50%) scale(1);
    `);

    spark.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${tx * 0.5}px), calc(-50% + ${ty * 0.5}px)) scale(1.35)`,
          opacity: 0.92,
          offset: 0.35
        },
        {
          transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0)`,
          opacity: 0
        }
      ],
      {
        duration: 550 + i * 30,
        delay: i * 18,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards'
      }
    );

    removeLater(spark, 750 + i * 50);
  }

  ink.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0)', opacity: 1 },
      { transform: 'translate(-50%, -50%) scale(0.62)', opacity: 0.72, offset: 0.4 },
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }
    ],
    {
      duration: 780,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards'
    }
  );

  ripple.animate(
    [
      { width: '0px', height: '0px', opacity: 1 },
      { width: '84px', height: '84px', opacity: 0.9, offset: 0.28 },
      { width: '210px', height: '210px', opacity: 0.25, offset: 0.72 },
      { width: '260px', height: '260px', opacity: 0 }
    ],
    {
      duration: 760,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards'
    }
  );

  setTimeout(() => {
    ink.remove();
    ripple.remove();
  }, 900);
}

let slideStartX = 0;
let slideDragging = false;

function slideStart(x) {
  slideDragging = true;
  slideStartX = x;
}

function slideEnd(x) {
  if (!slideDragging) return;
  slideDragging = false;

  const dx = slideStartX - x;
  const lastIndex = ui.slides.length - 1;

  if (dx > 40 && currentSlide < lastIndex) {
    const targetSlide = currentSlide + 1;
    triggerSlideInk(1, targetSlide);
    showSlide(targetSlide, true);
  } else if (dx < -40 && currentSlide > 0) {
    const targetSlide = currentSlide - 1;
    triggerSlideInk(-1, targetSlide);
    showSlide(targetSlide, true);
  }
}

function bindSlideEvents() {
  const startFromMouse = e => {
    e.preventDefault();
    slideStart(e.clientX);
  };

  const startFromTouch = e => {
    if (!e.touches || !e.touches[0]) return;
    slideStart(e.touches[0].clientX);
  };

  if (ui.wrap) {
    ui.wrap.addEventListener('mousedown', startFromMouse);
    ui.wrap.addEventListener('touchstart', startFromTouch, { passive: true });
  }

  window.addEventListener('mouseup', e => slideEnd(e.clientX));
  window.addEventListener('touchend', e => {
    if (e.changedTouches?.[0]) slideEnd(e.changedTouches[0].clientX);
  });

  if (ui.thumbRow) {
    ui.thumbRow.addEventListener('mousedown', startFromMouse);
    ui.thumbRow.addEventListener('touchstart', startFromTouch, { passive: true });
  }
}
bindSlideEvents();


/* ── SIZE CAROUSEL ── */
const sizeItems = SIZES.map(s => {
  const el = document.createElement('div');
  el.className = 'size-item';
  el.textContent = s;
  ui.carousel?.appendChild(el);
  return el;
});

function getRelativeSizeIndex(i) {
  let rel = wrapToArrayIndex(i - currentSize, sizeItems.length);
  if (rel > sizeItems.length / 2) rel -= sizeItems.length;
  return rel;
}

function setSizeItemState(el, rel, animate) {
  el.className = 'size-item';

  if      (rel ===  0) el.classList.add('pos-0');
  else if (rel ===  1) el.classList.add('pos-1');
  else if (rel === -1) el.classList.add('pos-neg1');
  else if (rel ===  2) el.classList.add('pos-2');
  else if (rel === -2) el.classList.add('pos-neg2');
  else                 el.classList.add('pos-hidden');

  if (!animate) {
    el.style.transition = 'none';
    requestAnimationFrame(() => {
      el.style.transition = '';
    });
  }
}

function renderSizeCarousel(animate = true) {
  sizeItems.forEach((el, i) => {
    setSizeItemState(el, getRelativeSizeIndex(i), animate);
  });

  updateSizeState(currentSize);
}

function goToSize(index, animate = true) {
  currentSize = wrapToArrayIndex(index, SIZES.length);
  renderSizeCarousel(animate);
}

function applyDragOffset(frac) {
  sizeItems.forEach((el, i) => {
    const rel = getRelativeSizeIndex(i);
    const adjRel = rel - frac;

    el.className = 'size-item';
    el.style.transition = 'none';

    let tx, sc, op;

    if (adjRel >= -0.5 && adjRel <= 0.5) {
      const t = adjRel;
      tx = 130 * t;
      sc = t >= 0 ? clamp(1 - 0.15 * t, 0.85, 1) : clamp(1 + 0.15 * t, 0.85, 1);
      op = t >= 0 ? clamp(1 - 0.55 * t, 0.45, 1) : clamp(1 + 0.55 * t, 0.45, 1);
    } else if (adjRel > 0.5 && adjRel <= 1.5) {
      const t = adjRel - 1;
      tx = 130 + 80 * t;
      sc = clamp(0.85 - 0.2 * t, 0.65, 0.85);
      op = clamp(0.45 - 0.25 * t, 0.2, 0.45);
    } else if (adjRel < -0.5 && adjRel >= -1.5) {
      const t = -(adjRel + 1);
      tx = -130 - 80 * t;
      sc = clamp(0.85 - 0.2 * t, 0.65, 0.85);
      op = clamp(0.45 - 0.25 * t, 0.2, 0.45);
    } else {
      el.style.opacity = 0;
      return;
    }

    if (window.innerWidth <= 640) tx *= 0.77;

    el.style.transform = `translateX(${tx}px) scale(${sc}) translateZ(0)`;
    el.style.opacity = op;
    el.style.filter = 'none';
    el.style.zIndex = adjRel === 0 ? 10 : (Math.abs(adjRel) < 1 ? 5 : 2);
  });
}

let sizeStartX = 0;
let sizeDragging = false;
let dragRel = 0;
let sizeVelocity = 0;
let sizeLastX = 0;
let sizeLastTime = 0;
let sizeAnimRAF = null;

function sizeStart(x) {
  sizeDragging = true;
  sizeStartX = x;
  sizeLastX = x;
  sizeLastTime = performance.now();
  sizeVelocity = 0;
  dragRel = 0;

  cancelAnimationFrame(sizeAnimRAF);
  ui.carousel?.classList.add('dragging');
}

function sizeMove(x) {
  if (!sizeDragging) return;

  const now = performance.now();
  const dt = now - sizeLastTime || 1;

  sizeVelocity = (x - sizeLastX) / dt;
  sizeLastX = x;
  sizeLastTime = now;

  dragRel = (sizeStartX - x) / SIZE_STEP;
  applyDragOffset(dragRel);
}

function sizeEnd() {
  if (!sizeDragging) return;
  sizeDragging = false;
  ui.carousel?.classList.remove('dragging');

  const momentumBoost = -sizeVelocity * 0.18;
  const totalRel = dragRel + momentumBoost;
  const steps = Math.round(totalRel);
  const clampedSteps = Math.sign(steps) * Math.min(Math.abs(steps), 1);

  if (clampedSteps !== 0) {
    goToSize(currentSize + clampedSteps, true);
  } else {
    goToSize(currentSize, true);
  }

  dragRel = 0;
  sizeVelocity = 0;
}

function bindSizeEvents() {
  if (!ui.carousel) return;

  ui.carousel.addEventListener('mousedown', e => {
    e.preventDefault();
    sizeStart(e.clientX);
  });

  window.addEventListener('mousemove', e => sizeMove(e.clientX));
  window.addEventListener('mouseup', () => sizeEnd());

  ui.carousel.addEventListener('touchstart', e => {
    if (e.touches?.[0]) sizeStart(e.touches[0].clientX);
  }, { passive: true });

  window.addEventListener('touchmove', e => {
    if (sizeDragging && e.touches?.[0]) sizeMove(e.touches[0].clientX);
  }, { passive: true });

  window.addEventListener('touchend', () => sizeEnd());
}
bindSizeEvents();


/* ── MULTI-ITEM PICKER ── */
const ALL_SIZES = SIZES;
let itemSpecs = [];

function previewText(spec) {
  return `${spec.color === 'white' ? 'أبيض' : 'أسود'} · ${spec.size}`;
}

function updatePreview(i, card) {
  const p = card.querySelector('.mi-preview');
  if (p) p.textContent = previewText(itemSpecs[i]);
}

function setPickerDotColor(dotEl, color, index) {
  if (!itemSpecs[index]) return;
  if (itemSpecs[index].color === color) return;

  itemSpecs[index].color = color;

  const colors = dotEl.closest('.mi-colors');
  if (colors) {
    colors.querySelectorAll('.mi-dot').forEach(x => x.classList.remove('active'));
  }

  dotEl.classList.add('active');

  dotEl.classList.remove('liquid-burst');
  void dotEl.offsetWidth;
  dotEl.classList.add('liquid-burst');

  const echo = document.createElement('span');
  echo.className = 'mi-dot-echo';
  echo.style.cssText = `
    position: absolute;
    inset: 6%;
    border-radius: 28%;
    pointer-events: none;
    z-index: -2;
    opacity: 0;
    transform: scale(.92);
    background: ${color === 'white'
      ? 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.26) 0%, rgba(255,255,255,.10) 30%, transparent 70%)'
      : 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.12) 0%, rgba(255,255,255,.05) 30%, transparent 70%)'};
    animation: liquidEcho .42s .04s cubic-bezier(.22,1,.36,1) forwards;
  `;
  dotEl.appendChild(echo);

  echo.addEventListener('animationend', () => {
    dotEl.classList.remove('liquid-burst');
    echo.remove();
  }, { once: true });
}

function setPickerSize(sizeEl, size, index) {
  if (!itemSpecs[index]) return;
  itemSpecs[index].size = size;

  const sizes = sizeEl.closest('.mi-sizes');
  if (sizes) {
    sizes.querySelectorAll('.mi-size').forEach(x => x.classList.remove('active'));
  }

  sizeEl.classList.add('active');
}

function createPickerCard(spec, index) {
  const card = document.createElement('div');
  card.className = 'mi-card';
  card.style.animationDelay = `${index * 0.06}s`;

  const num = document.createElement('div');
  num.className = 'mi-num';
  num.textContent = index + 2;

  const colors = document.createElement('div');
  colors.className = 'mi-colors';

  ['white', 'black'].forEach(color => {
    const dot = document.createElement('div');
    dot.className = `mi-dot mi-dot-${color}${spec.color === color ? ' active' : ''}`;
    dot.title = color === 'white' ? 'أبيض' : 'أسود';

    dot.onclick = () => {
      setPickerDotColor(dot, color, index);
      updatePreview(index, card);
    };

    colors.appendChild(dot);
  });

  const sep = document.createElement('div');
  sep.className = 'mi-sep';

  const sizes = document.createElement('div');
  sizes.className = 'mi-sizes';

  ALL_SIZES.forEach(size => {
    const btn = document.createElement('div');
    btn.className = `mi-size${spec.size === size ? ' active' : ''}`;
    btn.textContent = size;

    btn.onclick = () => {
      setPickerSize(btn, size, index);
      updatePreview(index, card);
    };

    sizes.appendChild(btn);
  });

  const preview = document.createElement('div');
  preview.className = 'mi-preview';
  preview.id = `mi-preview-${index}`;
  preview.textContent = previewText(spec);

  const designToggle = document.createElement('div');
designToggle.className = 'mi-design-toggle';
designToggle.innerHTML = `
  <label class="mi-design-lbl">
    <div class="mi-design-switch ${spec.applyDesign ? 'on' : ''}" data-idx="${index}">
      <div class="mi-design-knob"></div>
    </div>
    <span>نفس التصميم</span>
  </label>`;
designToggle.querySelector('.mi-design-switch').onclick = function() {
  itemSpecs[this.dataset.idx].applyDesign = !itemSpecs[this.dataset.idx].applyDesign;
  this.classList.toggle('on', itemSpecs[this.dataset.idx].applyDesign);
};
const topRow = document.createElement('div');
topRow.style.cssText = 'display:flex;align-items:center;gap:14px;width:100%';
topRow.append(num, colors, sep, sizes, preview);
card.style.flexDirection = 'column';
card.style.alignItems = 'stretch';
card.append(topRow, designToggle);
  return card;
}

function buildPicker(qty) {
  const wrap = $('multiPickerWrap');
  const picker = $('multiPicker');

  if (!wrap || !picker) return;

  const extra = qty - 1;

  if (extra <= 0) {
    wrap.style.display = 'none';
    itemSpecs = [];
    picker.innerHTML = '';
    return;
  }

  const prevSpecs = itemSpecs.slice();
  itemSpecs = [];

  wrap.style.display = '';
  picker.innerHTML = '';

  const fragment = document.createDocumentFragment();

  for (let i = 0; i < extra; i++) {
    const spec = prevSpecs[i] || {
      color: currentSlide === 0 ? 'white' : 'black',
      size: SIZES[currentSize],
      applyDesign: false
    };

    itemSpecs.push(spec);
    fragment.appendChild(createPickerCard(spec, i));
  }

  picker.appendChild(fragment);
}
/* ── PRICE SYSTEM ── */
const PRICE_STEP = 20;
let designSurchargePerUnit = 0;
let designSurchargeBreakdown = { text: null, image: null };

function getDiscountByQty(qty) {
  // جدول تخفيضات واضح وقابل للتعديل بسهولة
  const discountTable = {
    1: 0,
    2: 5,
    3: 8,
    4: 10,
    5: 12,
    6: 13,
    7: 14,
  };

  // 7 قطع فما فوق → الحد الأقصى 15%
  if (qty >= 7) return 15;

  return discountTable[qty] ?? 0;
}

function roundPrice(value) {
  return Math.round(value / PRICE_STEP) * PRICE_STEP;
}

function updatePriceDisplay(qty) {
  if (!ui.priceAmount) return;

  const discount    = getDiscountByQty(qty);
  const unitPrice   = roundPrice(BASE_PRICE * (1 - discount / 100));
  const surcharge   = designSurchargePerUnit || 0;
  const unitFinal   = unitPrice + surcharge;

  // ✅ السعر القديم ثابت دائمًا — لا يُخصَّم
  const oldUnit     = roundPrice(BASE_PRICE_OLD);
  const total       = unitFinal * qty;

  // Animation
  ui.priceAmount.style.transition = 'none';
  ui.priceAmount.style.transform  = 'translateY(-6px)';
  ui.priceAmount.style.opacity    = '0';

  setTimeout(() => {
    ui.priceAmount.textContent = unitFinal.toLocaleString('ar-DZ');

    if (ui.priceOld) {
      ui.priceOld.textContent = oldUnit.toLocaleString('ar-DZ') + ' دج';
      ui.priceOld.style.display = oldUnit > unitFinal ? 'inline' : 'none';
    }

    ui.priceAmount.style.transition = 'transform .3s cubic-bezier(.22,1,.36,1), opacity .25s ease';
    ui.priceAmount.style.transform  = 'translateY(0)';
    ui.priceAmount.style.opacity    = '1';
  }, 120);

  // Badge
  if (discount > 0) {
    ui.priceBadge.textContent         = `خصم ${discount}%`;
    ui.priceBadge.style.background    = 'rgba(60,220,130,.12)';
    ui.priceBadge.style.borderColor   = 'rgba(60,220,130,.3)';
    ui.priceBadge.style.color         = '#3cdc82';
    ui.priceLabelUnit.textContent     = 'سعر القطعة بعد الخصم';
  } else {
    ui.priceBadge.textContent         = 'السعر النهائي';
    ui.priceBadge.style.background    = 'rgba(255,255,255,.08)';
    ui.priceBadge.style.borderColor   = 'rgba(255,255,255,.14)';
    ui.priceBadge.style.color         = 'rgba(255,255,255,.7)';
    ui.priceLabelUnit.textContent     = 'سعر القطعة الواحدة';
  }

  // Design surcharge line
  
const dl = document.getElementById('priceDesignLine');
  if (dl) {
    if (surcharge > 0) {
      const parts = [];
      if (designSurchargeBreakdown.text) {
        const t = designSurchargeBreakdown.text;
        const areaTxt = t.areaCm2 ? ` (${t.areaCm2} سم²)` : '';
        parts.push(`نص${areaTxt} +${t.price} دج`);
      }
      if (designSurchargeBreakdown.image) {
        const im = designSurchargeBreakdown.image;
        const areaTxt = im.areaCm2 ? ` (${im.areaCm2} سم²)` : '';
        parts.push(`صورة${areaTxt} +${im.price} دج`);
      }
      dl.textContent = `تخصيص: ${parts.join(' · ')}`;
      dl.style.display = 'block';
    } else {
      dl.style.display = 'none';
    }
  }
  // Total line
  if (ui.priceTotalLine) {
    if (qty > 1 || surcharge > 0) {
      ui.priceTotalLine.textContent  = `المجموع: ${total.toLocaleString('ar-DZ')} دج`;
      ui.priceTotalLine.style.display = 'block';
    } else {
      ui.priceTotalLine.style.display = 'none';
    }
  }
}

window.setDesignSurcharge = function(amount, breakdown) {
  designSurchargePerUnit = Math.max(0, Math.round(amount || 0));
  designSurchargeBreakdown = breakdown || { text: null, image: null };
  const qty = parseInt(ui.fQty?.value, 10) || 1;
  updatePriceDisplay(qty);
};
/* ── QTY ── */
function changeQty(delta) {
  let val = parseInt(ui.fQty.value,10); if(isNaN(val)) val=1;
  val = clamp(val+delta,1,10); ui.fQty.value=String(val); ui.qtyNum.textContent=String(val);
  ui.qtyNum.classList.remove('bump-up','bump-down'); void ui.qtyNum.offsetWidth;
  ui.qtyNum.classList.add(delta>0?'bump-up':'bump-down');
  buildPicker(val);
  updatePriceDisplay(val);
}

/* ── BRING DELIVERY ── */

function getSelectedDeliveryPrice() {
  const wilaya = ui.fWilaya?.value || '';
  const info = DELIVERY_PRICES[wilaya];
  if (!info) return null;
  if (deliveryMode === 'home') return info.home ?? null;
  return info.desk ?? info.home ?? null;
}

let submitWaterRAF = null;
const SEND_WATER_DURATION = 14000;
const SEND_WATER_MAX = 96;
/* ── SOUND ENGINE: WATER ── */
const zvSound = (() => {
  let ctx = null;
  let bubbleNodes = null;

  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function makeNoiseBuffer(c, seconds) {
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startWaterLoop() {
    const c = getCtx();
    if (!c || bubbleNodes) return;

    const noiseBuf = makeNoiseBuffer(c, 2);
    const noise = c.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;

    const bandpass = c.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 900;
    bandpass.Q.value = 0.7;

    const gain = c.createGain();
    gain.gain.value = 0;

    const lfo = c.createOscillator();
    lfo.frequency.value = 0.35;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 350;
    lfo.connect(lfoGain);
    lfoGain.connect(bandpass.frequency);

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(c.destination);

    noise.start();
    lfo.start();
    gain.gain.linearRampToValueAtTime(0.05, c.currentTime + 0.6);

    const bubbleTimer = setInterval(() => {
      if (!bubbleNodes) return;
      const t = c.currentTime;
      const osc = c.createOscillator();
      const og = c.createGain();
      osc.type = 'sine';
      const freq = 220 + Math.random() * 480;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.8, t + 0.09);
      og.gain.setValueAtTime(0, t);
      og.gain.linearRampToValueAtTime(0.04, t + 0.015);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(og);
      og.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    }, 260);

    bubbleNodes = { noise, bandpass, gain, lfo, lfoGain, bubbleTimer };
  }

  function stopWaterLoop() {
    if (!bubbleNodes || !ctx) return;
    const t = ctx.currentTime;
    bubbleNodes.gain.gain.cancelScheduledValues(t);
    bubbleNodes.gain.gain.linearRampToValueAtTime(0, t + 0.35);
    clearInterval(bubbleNodes.bubbleTimer);
    const nodes = bubbleNodes;
    bubbleNodes = null;
    setTimeout(() => {
      try { nodes.noise.stop(); } catch (_) {}
      try { nodes.lfo.stop(); } catch (_) {}
    }, 400);
  }

  function playWaveCrash() {
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime;

    const noiseBuf = makeNoiseBuffer(c, 1.2);
    const noise = c.createBufferSource();
    noise.buffer = noiseBuf;

    const lowpass = c.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(2400, t);
    lowpass.frequency.exponentialRampToValueAtTime(220, t + 0.8);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.5, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);

    noise.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(c.destination);
    noise.start(t);
    noise.stop(t + 1.0);

    const thump = c.createOscillator();
    const thumpGain = c.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(140, t);
    thump.frequency.exponentialRampToValueAtTime(45, t + 0.3);
    thumpGain.gain.setValueAtTime(0.35, t);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    thump.connect(thumpGain);
    thumpGain.connect(c.destination);
    thump.start(t);
    thump.stop(t + 0.4);
  }

  return { startWaterLoop, stopWaterLoop, playWaveCrash };
})();
window.zvSound = zvSound;
/* ── Water Engine ── */
const _waterState = new WeakMap();
const MAX_BUB = 35;
function _initWaterCanvas(btn) {
  const el = btn.querySelector('.submit-btn-water');
  if (!el) return null;

  let canvas = el.querySelector('canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    el.appendChild(canvas);
  }

  const ctx = canvas.getContext('2d');

  const resize = () => {
    const dpr = devicePixelRatio || 1;
    const w   = btn.offsetWidth;
    const h   = btn.offsetHeight;
    canvas.width  = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width  = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const waves = [
    { amp: 4.0, freq: 0.016, speed:  0.55, phase: 0.0  },
    { amp: 2.8, freq: 0.026, speed: -0.85, phase: 2.1  },
    { amp: 1.8, freq: 0.040, speed:  1.25, phase: 4.7  },
    { amp: 1.1, freq: 0.062, speed: -1.70, phase: 1.3  },
    { amp: 0.6, freq: 0.090, speed:  2.10, phase: 3.5  },
  ];

  const bubbles = [];

  const foam = Array.from({ length: 28 }, () => ({
    x:       Math.random(),
    r:       0.8 + Math.random() * 3.2,
    offset:  Math.random() * Math.PI * 2,
    drift:   (Math.random() - 0.5) * 0.002,
    opacity: 0.08 + Math.random() * 0.22,
    pulse:   Math.random() * Math.PI * 2,
    pulseSpeed: 0.02 + Math.random() * 0.03,
  }));

  const shimmers = Array.from({ length: 7 }, () => ({
    x: 0.1 + Math.random() * 0.8,
    y: 0.1 + Math.random() * 0.8,
    w: 0.03 + Math.random() * 0.10,
    h: 0.05 + Math.random() * 0.12,
    angle:         -0.5 + Math.random() * 1.0,
    opacity:       0,
    targetOpacity: 0.08 + Math.random() * 0.14,
    fadeSpeed:     0.004 + Math.random() * 0.005,
    life:          Math.random() * 200,
    maxLife:       100 + Math.random() * 160,
  }));

  /* ── Particles: نقاط ضوء عائمة ── */
  const particles = Array.from({ length: 12 }, () => ({
    x: Math.random(),
    y: 0.2 + Math.random() * 0.7,
    r: 0.6 + Math.random() * 1.8,
    vy: -(0.04 + Math.random() * 0.08),
    vx: (Math.random() - 0.5) * 0.012,
    opacity: 0.15 + Math.random() * 0.30,
    life: Math.random() * 120,
    maxLife: 80 + Math.random() * 100,
  }));

  /* ── Caustics: تموجات ضوئية في القاع ── */
  const caustics = Array.from({ length: 6 }, () => ({
    x: Math.random(),
    y: 0.5 + Math.random() * 0.4,
    r: 0.05 + Math.random() * 0.12,
    speed: 0.003 + Math.random() * 0.005,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.04 + Math.random() * 0.08,
  }));

  const state = {
    canvas, ctx, resize,
    waves, bubbles, foam, shimmers, particles, caustics,
    currentFill: 0,
    targetFill:  0,
    t: 0,
    frame: 0,
    raf: null,
    active: false,
    glowPulse: 0,
  };

  _waterState.set(btn, state);
  return state;
}

function _getWaveY(waves, x, baseY, t, boost) {
  let s = 0;
  for (const w of waves) s += Math.sin(x * w.freq + t * w.speed + w.phase) * w.amp;
  return baseY + s * boost;
}

function _spawnBubble(bubbles, w, h, fillY) {
  const rand = Math.random();
  const r = rand < 0.55
    ? 0.8 + Math.random() * 2.0
    : rand < 0.82
      ? 3.0 + Math.random() * 4.5
      : 5.5 + Math.random() * 9.0;

  bubbles.push({
    x:    (0.06 + Math.random() * 0.88) * w,
    y:    fillY + Math.random() * 0.65 * (h - fillY),
    r,
    vy:   -(0.10 + Math.random() * 0.32) * (r < 3 ? 0.65 : 1.3),
    vx:   (Math.random() - 0.5) * 0.22,
    wobble:      Math.random() * Math.PI * 2,
    wobbleSpeed: 0.03 + Math.random() * 0.07,
    opacity:     0.20 + Math.random() * 0.40,
    life:    0,
    maxLife: 70 + Math.random() * 130,
    hue:  180 + Math.random() * 40,
  });
}

function _drawWaterFrame(btn) {
  const s = _waterState.get(btn);
  if (!s || !s.active) return;

  const pw = btn.offsetWidth;
  const ph = btn.offsetHeight;
  const { ctx, waves, bubbles, foam, shimmers, particles, caustics } = s;

  /* Auto-resize */
  const dpr = devicePixelRatio || 1;
  if (s.canvas.width !== pw * dpr || s.canvas.height !== ph * dpr) {
    s.canvas.width  = pw * dpr;
    s.canvas.height = ph * dpr;
    s.canvas.style.width  = pw + 'px';
    s.canvas.style.height = ph + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ── Smooth fill — سريع في البداية، يتباطأ عند الاقتراب ── */
  const gap = s.targetFill - s.currentFill;
  const spd = Math.abs(gap) > 0.08 ? 0.032 : Math.abs(gap) > 0.03 ? 0.018 : 0.009;
  s.currentFill += gap * spd;

  const cf       = s.currentFill;
  const nearFull = cf > 0.80;
  const boost    = nearFull ? 1 + (cf - 0.80) / 0.20 * 2.2 : 1;
  const fillY    = ph * (1 - cf);

  s.glowPulse += 0.04;
  ctx.clearRect(0, 0, pw, ph);

  if (cf < 0.003) {
    s.t += 0.020; s.frame++;
    s.raf = requestAnimationFrame(() => _drawWaterFrame(btn));
    return;
  }

  /* ── Clip rounded ── */
  ctx.save();
  ctx.beginPath();
  const cr = 14;
  ctx.moveTo(cr, 0); ctx.lineTo(pw - cr, 0);
  ctx.quadraticCurveTo(pw, 0, pw, cr);
  ctx.lineTo(pw, ph - cr);
  ctx.quadraticCurveTo(pw, ph, pw - cr, ph);
  ctx.lineTo(cr, ph);
  ctx.quadraticCurveTo(0, ph, 0, ph - cr);
  ctx.lineTo(0, cr);
  ctx.quadraticCurveTo(0, 0, cr, 0);
  ctx.closePath();
  ctx.clip();

  /* ── Body gradient — ألوان أعمق وأجمل ── */
  const bg = ctx.createLinearGradient(0, fillY, 0, ph);
  bg.addColorStop(0.00, `rgba(0,210,255,${0.22 + cf * 0.12})`);
  bg.addColorStop(0.20, `rgba(0,170,245,${0.45 + cf * 0.15})`);
  bg.addColorStop(0.55, `rgba(0,120,220,${0.65 + cf * 0.10})`);
  bg.addColorStop(0.85, `rgba(0,80,190,${0.78 + cf * 0.08})`);
  bg.addColorStop(1.00, `rgba(0,50,160,0.90)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, fillY, pw, ph - fillY);

  /* ── Caustics في القاع ── */
  for (const c of caustics) {
    c.phase += c.speed;
    const cx = c.x * pw;
    const cy = fillY + c.y * (ph - fillY);
    const pulse = 0.7 + 0.3 * Math.sin(c.phase);
    const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, c.r * pw * pulse);
    cg.addColorStop(0, `rgba(120,230,255,${c.opacity * pulse})`);
    cg.addColorStop(0.5, `rgba(80,200,255,${c.opacity * 0.4 * pulse})`);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, c.r * pw * pulse, c.r * pw * 0.4 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /* ── موجة رئيسية ── */
  ctx.beginPath();
  ctx.moveTo(0, ph);
  for (let x = 0; x <= pw; x += 1.2) {
    ctx.lineTo(x, Math.max(0, _getWaveY(waves, x, fillY, s.t, boost)));
  }
  ctx.lineTo(pw, ph);
  ctx.closePath();
  const wg = ctx.createLinearGradient(0, fillY - 20, 0, fillY + 28);
  wg.addColorStop(0,   'rgba(0,230,255,0.00)');
  wg.addColorStop(0.35,'rgba(60,210,255,0.22)');
  wg.addColorStop(0.7, 'rgba(0,190,255,0.48)');
  wg.addColorStop(1,   'rgba(0,160,240,0.55)');
  ctx.fillStyle = wg;
  ctx.fill();

  /* ── موجة ثانية (عكسية) ── */
  ctx.beginPath();
  ctx.moveTo(0, ph);
  for (let x = 0; x <= pw; x += 1.2) {
    ctx.lineTo(x, Math.max(0, _getWaveY(waves, x, fillY + 4, s.t * 0.68 + 2.0, boost)));
  }
  ctx.lineTo(pw, ph);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0,210,255,0.09)';
  ctx.fill();

  /* ── موجة ثالثة خفية ── */
  ctx.beginPath();
  ctx.moveTo(0, ph);
  for (let x = 0; x <= pw; x += 2) {
    ctx.lineTo(x, Math.max(0, _getWaveY(waves, x, fillY + 8, s.t * 0.45 - 1.0, boost * 0.7)));
  }
  ctx.lineTo(pw, ph);
  ctx.closePath();
  ctx.fillStyle = 'rgba(150,240,255,0.04)';
  ctx.fill();

  /* ── Surface glow متحرك ── */
  const glowY   = fillY - 2 + Math.sin(s.glowPulse) * 2;
  const glowAlpha = 0.12 + 0.06 * Math.sin(s.glowPulse * 0.7);
  const surfaceGlow = ctx.createLinearGradient(0, glowY - 10, 0, glowY + 18);
  surfaceGlow.addColorStop(0, `rgba(180,245,255,${glowAlpha * 0.4})`);
  surfaceGlow.addColorStop(0.4, `rgba(100,230,255,${glowAlpha})`);
  surfaceGlow.addColorStop(1, 'rgba(0,200,255,0.00)');
  ctx.fillStyle = surfaceGlow;
  ctx.fillRect(0, glowY - 10, pw, 28);

  /* ── انعكاس جانبي ── */
  const lg = ctx.createLinearGradient(0, fillY, 18, fillY);
  lg.addColorStop(0, 'rgba(160,235,255,0.22)');
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, fillY, 18, ph - fillY);

  const rg = ctx.createLinearGradient(pw, fillY, pw - 18, fillY);
  rg.addColorStop(0, 'rgba(160,235,255,0.16)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(pw - 18, fillY, 18, ph - fillY);

  /* ── Shimmers ── */
  for (const sh of shimmers) {
    sh.life++;
    if (sh.life < sh.maxLife * 0.3)       sh.opacity = Math.min(sh.opacity + sh.fadeSpeed, sh.targetOpacity);
    else if (sh.life > sh.maxLife * 0.65) sh.opacity = Math.max(sh.opacity - sh.fadeSpeed * 0.8, 0);
    if (sh.life >= sh.maxLife) {
      sh.life = 0;
      sh.x = 0.08 + Math.random() * 0.84;
      sh.y = 0.05 + Math.random() * 0.88;
      sh.targetOpacity = 0.07 + Math.random() * 0.14;
    }
    ctx.save();
    ctx.translate(sh.x * pw, fillY + sh.y * (ph - fillY));
    ctx.rotate(sh.angle + s.t * 0.008);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, sh.w * pw);
    sg.addColorStop(0, `rgba(220,248,255,${sh.opacity})`);
    sg.addColorStop(0.5, `rgba(180,235,255,${sh.opacity * 0.4})`);
    sg.addColorStop(1, 'rgba(180,235,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, sh.w * pw, sh.h * ph * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ── Particles (نقاط ضوئية عائمة) ── */
  for (const p of particles) {
    p.x = (p.x + p.vx + 1) % 1;
    p.y += p.vy;
    p.life++;
    const py = fillY + p.y * (ph - fillY);
    if (py < fillY + 4 || p.life > p.maxLife) {
      p.y = 0.3 + Math.random() * 0.65;
      p.life = 0;
      p.x = Math.random();
      p.vy = -(0.04 + Math.random() * 0.08);
    }
    const fadeIn  = Math.min(1, p.life / 20);
    const fadeOut = p.life > p.maxLife * 0.7 ? 1 - (p.life - p.maxLife * 0.7) / (p.maxLife * 0.3) : 1;
    const alpha   = p.opacity * fadeIn * fadeOut * Math.min(1, cf * 6);
    const pg = ctx.createRadialGradient(p.x * pw, py, 0, p.x * pw, py, p.r * 2.5);
    pg.addColorStop(0, `rgba(255,255,255,${alpha})`);
    pg.addColorStop(1, 'rgba(200,240,255,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(p.x * pw, py, p.r * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  /* ── Bubbles spawn ── */
  const spawnRate = nearFull ? 8 : 16;
  if (s.frame % spawnRate === 0 && cf > 0.05 && bubbles.length < MAX_BUB) {
    _spawnBubble(bubbles, pw, ph, fillY);
    if (nearFull) _spawnBubble(bubbles, pw, ph, fillY);
  }

  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.wobble += b.wobbleSpeed;
    b.x  += b.vx + Math.sin(b.wobble) * 0.22;
    b.y  += b.vy * (1 + cf * 0.4);
    b.life++;

    const sy = _getWaveY(waves, b.x, fillY, s.t, boost);
    if (b.y - b.r < sy || b.y < 0 || b.life > b.maxLife) {
      bubbles.splice(i, 1);
      continue;
    }

    const fadeIn  = Math.min(1, b.life / 14);
    const distSurf = b.y - sy;
    const fadeOut = distSurf < b.r * 5 ? distSurf / (b.r * 5) : 1;
    const alpha   = b.opacity * fadeIn * fadeOut;

    /* ظل الفقاعة */
    ctx.beginPath();
    ctx.arc(b.x + 1.2, b.y + 1.2, b.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0,60,140,${alpha * 0.18})`;
    ctx.fill();

    /* جسم الفقاعة */
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    const bbg = ctx.createRadialGradient(
      b.x - b.r * 0.35, b.y - b.r * 0.35, 0,
      b.x, b.y, b.r
    );
    bbg.addColorStop(0,   `rgba(255,255,255,${alpha * 0.75})`);
    bbg.addColorStop(0.4, `rgba(190,238,255,${alpha * 0.28})`);
    bbg.addColorStop(0.8, `rgba(100,190,255,${alpha * 0.12})`);
    bbg.addColorStop(1,   `rgba(60,140,220,${alpha * 0.06})`);
    ctx.fillStyle = bbg;
    ctx.fill();

    /* حافة الفقاعة */
    ctx.strokeStyle = `rgba(200,240,255,${alpha * 0.50})`;
    ctx.lineWidth   = 0.7;
    ctx.stroke();

    /* بريق داخلي */
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.30, b.y - b.r * 0.30, b.r * 0.20, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${alpha * 0.85})`;
    ctx.fill();

    /* بريق ثانوي صغير */
    ctx.beginPath();
    ctx.arc(b.x + b.r * 0.22, b.y - b.r * 0.18, b.r * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${alpha * 0.5})`;
    ctx.fill();
  }

  /* ── Foam متنفس ── */
  for (const f of foam) {
    f.x = (f.x + f.drift + 1) % 1;
    f.pulse += f.pulseSpeed;
    const fx    = f.x * pw;
    const fy    = _getWaveY(waves, fx, fillY, s.t + f.offset, boost);
    const pulsR = f.r * (0.88 + 0.12 * Math.sin(f.pulse));
    const alpha = f.opacity * Math.min(1, cf * 6) * (nearFull ? 1.5 : 1);
    ctx.beginPath();
    ctx.arc(fx, fy, pulsR, 0, Math.PI * 2);
    const fg = ctx.createRadialGradient(fx - pulsR * 0.3, fy - pulsR * 0.3, 0, fx, fy, pulsR);
    fg.addColorStop(0, `rgba(255,255,255,${alpha})`);
    fg.addColorStop(1, `rgba(200,240,255,${alpha * 0.2})`);
    ctx.fillStyle = fg;
    ctx.fill();
  }

  /* ── Near-full: تعزيز الأمواج ── */
  waves[0].amp = nearFull ? 5.0 : 4.0;
  waves[1].amp = nearFull ? 3.6 : 2.8;
  waves[4].amp = nearFull ? 1.2 : 0.6;

  ctx.restore();
  s.t += 0.020;
  s.frame++;
  s.raf = requestAnimationFrame(() => _drawWaterFrame(btn));
}

function startSubmitWater(btn) {
  if (!btn) return;
  cancelAnimationFrame(submitWaterRAF);

  let s = _waterState.get(btn);
  if (!s) s = _initWaterCanvas(btn);
  if (!s) return;

  s.active      = true;
  s.currentFill = 0;
  s.targetFill  = 0;
  zvSound.startWaterLoop();

  const start = performance.now();

  const tick = (now) => {
    const t = Math.min((now - start) / SEND_WATER_DURATION, 1);

    /* ── منحنى ذكي: سريع جداً في البداية، يتباطأ عند الاقتراب ── */
    let eased;
    if (t < 0.15) {
      /* انطلاق سريع جداً */
      eased = t * 4.5;
    } else if (t < 0.60) {
      /* صعود خطي ثابت */
      eased = 0.675 + (t - 0.15) * 1.30;
    } else if (t < 0.85) {
      /* تباطؤ تدريجي */
      eased = 0.675 + 0.45 * 1.30 + (t - 0.60) * 0.52;
    } else {
      /* اقتراب بطيء من النهاية */
      eased = 0.675 + 0.45 * 1.30 + 0.25 * 0.52 + (t - 0.85) * 0.18;
    }

    s.targetFill = Math.min(SEND_WATER_MAX / 100, Math.max(0.10, eased));

    if (t < 1 && btn.classList.contains('sending')) {
      submitWaterRAF = requestAnimationFrame(tick);
    } else {
      submitWaterRAF = null;
    }
  };

  if (!s.raf) _drawWaterFrame(btn);
  submitWaterRAF = requestAnimationFrame(tick);
}

function stopSubmitWater(btn) {
  cancelAnimationFrame(submitWaterRAF);
  submitWaterRAF = null;
  zvSound.stopWaterLoop();

  const s = _waterState.get(btn);
  if (s) {
    s.active      = false;
    s.targetFill  = 0;
    s.currentFill = 0;
    cancelAnimationFrame(s.raf);
    s.raf = null;
    if (s.canvas) {
      s.ctx.clearRect(0, 0, s.canvas.width, s.canvas.height);
    }
  }
  if (!btn) return;
  btn.classList.remove('sending');
}

/* ── SUBMIT ── */
  async function submitOrder() {
    if (submitLock) return;
    submitLock = true;

    const name    = ui.fName?.value.trim() || '';
    const phone   = ui.fPhone?.value.trim() || '';
    const color   = ui.fColor?.value || '';
    const size    = ui.sizeCurrent?.textContent || 'M';
    const qty     = ui.fQty?.value || '';
    const wilaya  = ui.fWilaya?.value || '';
    const region  = ui.fRegion?.value || '';
    const notes   = ui.fNotes?.value.trim() || '';
    const deliveryPrice = getSelectedDeliveryPrice();
const designImage = document.getElementById('fDesignImage')?.value || null;
if (!name || !phone) {
      showToast('الرجاء ملء الاسم ورقم الهاتف.', 'حقول مطلوبة', 'error');
      submitLock = false;
      return;
    }
    if (!wilaya) {
      showToast('الرجاء اختيار الولاية.', 'بيانات الموقع ناقصة', 'error');
      submitLock = false;
      return;
    }
    if (deliveryMode === 'home' && !region) {
      showToast('الرجاء اختيار المنطقة / البلدية للتوصيل إلى المنزل.', 'بيانات الموقع ناقصة', 'error');
      submitLock = false;
      return;
    }
    const _tdzStatus = window.tdzDesignStatus?.();
    if (_tdzStatus?.needsSave && !_tdzStatus?.isSaved) {
      showToast('لا تنس حفظ تصميمك قبل المتابعة', 'على مهلك', 'warn');
      submitLock = false;
      return;
    }
    const textDesignImage = await (window.getTextDesignImage ? window.getTextDesignImage() : Promise.resolve(null));
    const city    = deliveryMode === 'home' ? `${wilaya} - ${region}` : wilaya;
    const orderId = ensureOrderId();

    const btn     = ui.submitBtn;
    const oldText = btn?.querySelector('.submit-btn-label')?.textContent || btn?.textContent || '';

    if (btn) {
      btn.disabled = true;
      btn.dataset.originalText = oldText;
      const lbl = btn.querySelector('.submit-btn-label');
      if (lbl) lbl.textContent = 'جارٍ الإرسال...';
      btn.classList.add('sending');
      startSubmitWater(btn);
    }

    const softNoticeTimer = setTimeout(() => {
      showToast('ما زال الطلب قيد الإرسال، انتظر قليلاً.', 'جارٍ الإرسال', 'warn');
    }, SOFT_WAIT_MS);

    const { controller, timer } = createFetchTimeout(HARD_TIMEOUT_MS);

    try {
    
    
      const res = await fetch(ORDER_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
  orderId,
  name,
  phone,
  color,
  size,
  qty,
  city,
  notes,
  deliveryMode,
  deliveryPrice,
  designSurcharge: designSurchargePerUnit,
  items: itemSpecs.length > 0 ? itemSpecs : null,
  designImage,
  textDesignImage
})
      });

      let data = {};
      try {
        data = await res.json();
      } catch (_) {
        data = {};
      }

      if (res.ok && data.success) {
        clearOrderId();
        showSuccessUI();
        return;
      }

      if (data?.status === 'processing' || data?.error === 'ORDER_PROCESSING') {
        await resolveAfterUncertainOutcome(orderId);
        return;
      }

      if (
        data?.error === 'TELEGRAM_TIMEOUT' ||
        data?.error === 'TELEGRAM_SEND_FAILED' ||
        data?.error === 'SERVER_ERROR'
      ) {
        await resolveAfterUncertainOutcome(orderId);
        return;
      }

      await resolveAfterUncertainOutcome(orderId);
    } catch (err) {
      await resolveAfterUncertainOutcome(orderId);
    } finally {
      clearTimeout(timer);
      clearTimeout(softNoticeTimer);

      if (btn) {
        stopSubmitWater(btn);
        btn.disabled = false;
        btn.classList.remove('sending');
        const lbl = btn.querySelector('.submit-btn-label');
        if (lbl) lbl.textContent = btn.dataset.originalText || oldText;
      }

      submitLock = false;
    }
  }

  /* ── RESET ── */
  function resetForm() {
    if (ui.fName)  ui.fName.value = '';
    if (ui.fPhone) ui.fPhone.value = '';
    if (ui.fNotes) ui.fNotes.value = '';

    ui.fWilaya.value = '';
    ui.fRegion.value = '';

    wilayaTriggerText.textContent = 'اختر الولاية...';
    wilayaTriggerText.classList.add('placeholder');

    regionTriggerText.textContent = 'اختر المنطقة...';
    regionTriggerText.classList.add('placeholder');

    regionTrigger.classList.add('disabled');
    ui.regionAnim.classList.remove('show');
    hideDeliveryPrice();

    setDeliveryMode('desk');

    if (ui.fQty)   ui.fQty.value = '1';
    if (ui.qtyNum) ui.qtyNum.textContent = '1';

    if (ui.fColor)   ui.fColor.value = 'أبيض';
    if (ui.sumColor) ui.sumColor.textContent = 'أبيض';
    if (ui.sumDot)   ui.sumDot.className = 'sum-dot white';
    if (ui.sumSize)  ui.sumSize.textContent = 'M';
    if (ui.sizeCurrent) ui.sizeCurrent.textContent = 'M';

    buildPicker(1);
    updatePriceDisplay(1);

    currentSlide = 0;
    currentSize  = 0;
    showSlide(0, false);
    goToSize(0, false);

    if (ui.submitBtn)  stopSubmitWater(ui.submitBtn);
    if (ui.formWrap)   ui.formWrap.style.display = '';
    if (ui.successMsg) ui.successMsg.classList.remove('show');
  }

  /* ── EASTER EGG ── */
  (() => {
    const mark        = $('brandMark');
    const brandLink   = $('brandLink');
    const ring        = $('markRing');
    const circle      = $('ringCircle');
    const eggOverlay  = $('eggOverlay');
    const HOLD_MS     = 3000;
    const CIRCUMFERENCE = 2 * Math.PI * 22;
    let holdTimer = null, startTime = 0, rafId = null, triggered = false;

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

    window.closeEgg = closeEgg;

    brandLink.addEventListener('click', e => {
      if (triggered) e.preventDefault();
    });

    mark.addEventListener('mousedown', startHold);
    window.addEventListener('mouseup', cancelHold);
    mark.addEventListener('touchstart', startHold, { passive: false });
    window.addEventListener('touchcancel', cancelHold);
  })();

  window.changeQty   = changeQty;
  window.submitOrder = submitOrder;
  window.resetForm   = resetForm;

  /* ── INIT ── */
  showSlide(0, false);
  goToSize(0, false);
  updatePriceDisplay(1);
  setDeliveryMode('desk');
  refreshRegionAvailability();

  // ربط زر المسح المخصص بحقل البحث
  const clearBtn = $('luxSearchClear');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      sheetSearch.value = '';
      sheetSearch.focus();
      clearBtn.classList.remove('visible');
      renderSheetItems(overlay._items, overlay._selected, '');
    });
  }

  // إظهار/إخفاء زر المسح عند الكتابة
  sheetSearch.addEventListener('input', () => {
    renderSheetItems(overlay._items, overlay._selected, sheetSearch.value);
    if (clearBtn) clearBtn.classList.toggle('visible', sheetSearch.value.length > 0);
  });

  const revIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) e.target.classList.add('show');
    });
  }, { threshold: 0.08 });

  document.querySelectorAll('.reveal').forEach(el => revIO.observe(el));
  let _resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(_resizeTimer);
    _resizeTimer = setTimeout(() => renderSizeCarousel(false), 150);
  });
})();

(() => {
  const ARM_MS     = 1500;
  const TOTAL_MS   = 5000;
  const WHISPER_MS = 2600;
  const FADE_MS    = 520;

  const bands = document.querySelectorAll('.price-band');
  if (!bands.length) return;

  const svgNS = 'http://www.w3.org/2000/svg';

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function setupBand(band) {
    if (band.dataset.lpReady === '1') return;
    band.dataset.lpReady = '1';

    band.style.position = band.style.position || 'relative';
    band.style.overflow = 'hidden';

    const layer = document.createElement('div');
    layer.className = 'price-longpress-layer';
    band.appendChild(layer);

    const canvas = document.createElement('canvas');
    canvas.className = 'price-longpress-canvas';
    layer.appendChild(canvas);

    const orb = document.createElement('div');
    orb.className = 'price-longpress-orb';
    layer.appendChild(orb);

    const svg = document.createElementNS(svgNS, 'svg');
    svg.classList.add('price-longpress-ring');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');

    const ringPath = document.createElementNS(svgNS, 'path');
    ringPath.setAttribute(
      'd',
      'M 12 1 H 88 A 11 11 0 0 1 99 12 V 88 A 11 11 0 0 1 88 99 H 12 A 11 11 0 0 1 1 88 V 12 A 11 11 0 0 1 12 1 Z'
    );
    svg.appendChild(ringPath);
    layer.appendChild(svg);

    const whisper = document.createElement('div');
    whisper.className = 'price-whisper';
    whisper.setAttribute('role', 'status');
    whisper.setAttribute('aria-live', 'polite');
    whisper.textContent = 'وصلتنا رسالتك، سنحاول تقليل السعر قريبًا...';
    document.body.appendChild(whisper);

    const ctx = canvas.getContext('2d');

    let ringLength = 320;
    try {
      ringLength = ringPath.getTotalLength();
    } catch {}

    let activePointerId = null;
    let holdStart = 0;
    let armed = false;
    let active = false;
    let completed = false;
    let destroyed = false;

    let armTimer = 0;
    let finishTimer = 0;
    let whisperTimer = 0;
    let rafId = 0;
    let fadeRaf = 0;
    let whisperToken = 0;

    const particles = [];

    function resizeCanvas() {
      const rect = band.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));

      canvas.width = w;
      canvas.height = h;
      canvas.style.width = rect.width + 'px';
      canvas.style.height = rect.height + 'px';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnParticle(progress) {
      const rect = band.getBoundingClientRect();
      const count = progress > 0.65 ? 2 : 1;

      for (let i = 0; i < count; i++) {
        particles.push({
          x: rect.width * (0.22 + Math.random() * 0.56),
          y: rect.height * (0.18 + Math.random() * 0.6),
          r: 0.8 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 0.32,
          vy: -(0.18 + Math.random() * 0.45),
          life: 0,
          maxLife: 50 + Math.random() * 35,
          alpha: 0.12 + Math.random() * 0.2
        });
      }
    }

    function drawParticles(progress) {
      const rect = band.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);

      if (progress > 0.02 && Math.random() < 0.14 + progress * 0.08) {
        spawnParticle(progress);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life += 1;

        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }

        const inFade = Math.min(1, p.life / 12);
        const outFade = p.life > p.maxLife * 0.72
          ? 1 - (p.life - p.maxLife * 0.72) / (p.maxLife * 0.28)
          : 1;

        const alpha = p.alpha * inFade * outFade * (0.55 + progress * 0.45);

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.fill();
      }
    }

    function updateRing(progress) {
      const dashOffset = ringLength * (1 - progress);
      ringPath.style.strokeDasharray = `${ringLength} ${ringLength}`;
      ringPath.style.strokeDashoffset = `${dashOffset}`;
      ringPath.style.strokeWidth = `${1.55 + progress * 0.75}`;
    }

    function animate() {
      if (!active || destroyed) return;

      const elapsed = performance.now() - holdStart;
      const progress = clamp((elapsed - ARM_MS) / (TOTAL_MS - ARM_MS), 0, 1);

      updateRing(progress);
      orb.style.width  = `${52 + progress * 20}px`;
      orb.style.height = `${52 + progress * 20}px`;

      drawParticles(progress);

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      }
    }

    function positionWhisper() {
      const rect = band.getBoundingClientRect();
      const margin = 12;
      const preferredWidth = Math.min(window.innerWidth - margin * 2, 380);
      whisper.style.width = `${preferredWidth}px`;

      const whisperRect = whisper.getBoundingClientRect();

      let left = rect.left + rect.width / 2;
      left = clamp(
        left,
        margin + whisperRect.width / 2,
        window.innerWidth - margin - whisperRect.width / 2
      );

      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;

      let top;
      let place = 'below';

      if (spaceAbove >= whisperRect.height + 16 && spaceAbove >= spaceBelow) {
        top = rect.top - whisperRect.height - 14;
        place = 'above';
      } else if (spaceBelow >= whisperRect.height + 16) {
        top = rect.bottom + 14;
        place = 'below';
      } else {
        top = clamp(
          (window.innerHeight - whisperRect.height) / 2,
          margin,
          window.innerHeight - margin - whisperRect.height
        );
        place = 'center';
      }

      whisper.dataset.place = place;
      whisper.style.left = `${left}px`;
      whisper.style.top  = `${top}px`;
    }

    function showWhisper() {
      if (destroyed) return;

      const token = ++whisperToken;
      clearTimeout(whisperTimer);
      whisper.classList.remove('show');

      requestAnimationFrame(() => {
        if (destroyed || token !== whisperToken) return;

        positionWhisper();
        whisper.classList.add('show');

        whisperTimer = window.setTimeout(() => {
          if (destroyed || token !== whisperToken) return;
          whisper.classList.remove('show');
        }, WHISPER_MS);
      });
    }

    function clearTimers() {
      clearTimeout(armTimer);
      clearTimeout(finishTimer);
      armTimer = 0;
      finishTimer = 0;
    }

    function resetVisuals() {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(fadeRaf);
      rafId = 0;
      fadeRaf = 0;

      band.classList.remove('lp-armed', 'lp-active');

      ringPath.style.strokeDasharray = `${ringLength} ${ringLength}`;
      ringPath.style.strokeDashoffset = `${ringLength}`;
      ringPath.style.strokeWidth = '1.6';
      ringPath.style.stroke = 'rgba(255,255,255,0)';

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.length = 0;

      orb.style.width = '52px';
      orb.style.height = '52px';
    }

    function fadeOutAndReset() {
      const start = performance.now();
      const initialDash = parseFloat(ringPath.style.strokeDashoffset || `${ringLength}`) || ringLength;

      function step(now) {
        const t = clamp((now - start) / FADE_MS, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);

        ringPath.style.strokeDashoffset = `${initialDash + (ringLength - initialDash) * ease}`;
        ringPath.style.stroke = `rgba(255,255,255,${0.82 * (1 - ease)})`;

        drawParticles(1 - ease);

        if (t < 1) {
          fadeRaf = requestAnimationFrame(step);
        } else {
          resetVisuals();
          active = false;
          armed = false;
          completed = false;
          activePointerId = null;
        }
      }

      fadeRaf = requestAnimationFrame(step);
    }

    function startHold(e) {
      if (destroyed) return;
      if (activePointerId !== null) return;
      if (e.target.closest('button, a, input, textarea, select, [data-no-longpress]')) return;

      e.preventDefault();

      activePointerId = e.pointerId ?? 'mouse';
      holdStart = performance.now();
      armed = false;
      active = false;
      completed = false;
      particles.length = 0;

      resizeCanvas();
      resetVisuals();
      clearTimers();

      if (band.setPointerCapture && e.pointerId !== undefined) {
        try {
          band.setPointerCapture(e.pointerId);
        } catch {}
      }

      armTimer = setTimeout(() => {
        if (activePointerId === null || destroyed) return;

        armed = true;
        active = true;
        band.classList.add('lp-armed', 'lp-active');

        ringPath.style.strokeDasharray = `${ringLength} ${ringLength}`;
        ringPath.style.strokeDashoffset = `${ringLength}`;
        animate();
      }, ARM_MS);

      finishTimer = setTimeout(() => {
        if (destroyed) return;
        if (activePointerId === null) return;
        if (!active) return;

        completed = true;
        clearTimers();
        showWhisper();
        fadeOutAndReset();
      }, TOTAL_MS);
    }

    function endHold(e) {
      if (destroyed) return;

      const id = e?.pointerId ?? 'mouse';
      if (activePointerId !== null && id !== activePointerId) return;
      if (activePointerId === null) return;

      activePointerId = null;
      clearTimers();

      if (!armed) {
        resetVisuals();
        active = false;
        completed = false;
        return;
      }

      if (!completed) {
        fadeOutAndReset();
      }
    }

    function cancelHold(e) {
      endHold(e);
    }

    band.addEventListener('pointerdown', startHold, { passive: false });
    window.addEventListener('pointerup', endHold, { passive: true });
    window.addEventListener('pointercancel', cancelHold, { passive: true });

    window.addEventListener('blur', () => {
      if (activePointerId !== null) {
        activePointerId = null;
        clearTimers();
        fadeOutAndReset();
      }
    }, { passive: true });

    band.addEventListener('contextmenu', e => e.preventDefault());
    band.addEventListener('selectstart', e => e.preventDefault());

    window.addEventListener('resize', () => {
      if (!destroyed) resizeCanvas();
    }, { passive: true });

    resizeCanvas();
    resetVisuals();

    return () => {
      destroyed = true;
      clearTimers();
      clearTimeout(whisperTimer);
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(fadeRaf);
      whisper.remove();
    };
  }

  bands.forEach(setupBand);
})();


(() => {
  const dz        = document.getElementById('designDropzone');
  const fileInput = document.getElementById('designFileInput');
  if (!dz || !fileInput) return;

  const analysisLbl  = document.getElementById('designAnalysisLabel');
  const metricsWrap  = document.getElementById('designMetrics');
  const previewImg   = document.getElementById('designPreviewImg');
  const removeBtn    = document.getElementById('designRemoveBtn');
  const hiddenData   = document.getElementById('fDesignImage');
  

  // ── عتبات الجودة (قابلة للتعديل لاحقاً) ──
  const MIN_SHORT_SIDE   = 900;
  const MIN_MEGAPIXELS   = 1.15e6;
  const SHARPNESS_MIN    = 45;
  const EDGE_DENSITY_MIN = 0.012;
  const ANALYSIS_SAMPLE  = 480;
  const OUTPUT_MAX_DIM   = 1600;

  const metricEls = {
    res:    metricsWrap.querySelector('[data-metric="res"]'),
    sharp:  metricsWrap.querySelector('[data-metric="sharp"]'),
    design: metricsWrap.querySelector('[data-metric="design"]'),
  };

  function setMetric(key, state) {
    const el = metricEls[key];
    if (!el) return;
    el.classList.remove('pending', 'pass', 'fail');
    el.classList.add(state);
  }
  function resetMetrics() {
    Object.keys(metricEls).forEach(k => setMetric(k, 'pending'));
  }
  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
  function openPicker() { fileInput.click(); }

  dz.addEventListener('click', () => {
    if (dz.classList.contains('accepted') || dz.classList.contains('analyzing')) return;
    openPicker();
  });
  dz.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') &&
        !dz.classList.contains('accepted') && !dz.classList.contains('analyzing')) {
      e.preventDefault();
      openPicker();
    }
  });

  ['dragenter', 'dragover'].forEach(ev => {
    dz.addEventListener(ev, e => {
      e.preventDefault();
      if (dz.classList.contains('analyzing')) return;
      dz.classList.add('drag-over');
    });
  });
  ['dragleave', 'drop'].forEach(ev => {
    dz.addEventListener(ev, e => {
      e.preventDefault();
      dz.classList.remove('drag-over');
    });
  });
  dz.addEventListener('drop', e => {
    const f = e.dataTransfer?.files?.[0];
    if (f) handleFile(f);
  });

  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) handleFile(f);
    fileInput.value = '';
  });

  removeBtn.addEventListener('click', e => {
    e.stopPropagation();
    resetDropzone();
  });

  function resetDropzone() {
  dz.classList.remove('accepted', 'analyzing', 'drag-over');
  previewImg.src = '';
  hiddenData.value = '';
  resetMetrics();
}
  function shakeReject(message) {
    dz.classList.remove('analyzing');
    dz.classList.add('shake');
    setTimeout(() => dz.classList.remove('shake'), 460);
    if (window.showToast) window.showToast(message, 'جودة الصورة غير كافية', 'error');
  }

  async function handleFile(file) {
    if (!file.type || !file.type.startsWith('image/')) {
      shakeReject('الملف المختار ليس صورة صالحة.');
      return;
    }

    dz.classList.remove('accepted');
    dz.classList.add('analyzing');
    resetMetrics();
    analysisLbl.textContent = 'جاري فحص الجودة...';

    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = async () => {
      try {
        await wait(160);
        const w = img.naturalWidth, h = img.naturalHeight;
        const shortSide = Math.min(w, h);
        const megapixels = w * h;
        const resOk = shortSide >= MIN_SHORT_SIDE && megapixels >= MIN_MEGAPIXELS;
        setMetric('res', resOk ? 'pass' : 'fail');

        if (!resOk) {
          await wait(260);
          shakeReject(`دقة الصورة منخفضة (${w}×${h}). الرجاء رفع صورة بجودة HD (لا تقل عن ${MIN_SHORT_SIDE}px للبعد الأقصر).`);
          URL.revokeObjectURL(url);
          return;
        }

        await wait(220);
        analysisLbl.textContent = 'تحليل الوضوح والحدّة...';

        const { ctx, sw, sh } = drawSample(img, ANALYSIS_SAMPLE);
        const gray = toGrayscale(ctx, sw, sh);

        const sharpness = laplacianVariance(gray, sw, sh);
        const sharpOk = sharpness >= SHARPNESS_MIN;
        setMetric('sharp', sharpOk ? 'pass' : 'fail');

        if (!sharpOk) {
          await wait(260);
          shakeReject('الصورة تبدو ضبابية أو غير واضحة. الرجاء رفع صورة أكثر حدّة.');
          URL.revokeObjectURL(url);
          return;
        }

        await wait(220);
        analysisLbl.textContent = 'فحص وضوح التصميم...';

        const edgeDensity = sobelEdgeDensity(gray, sw, sh);
        const designOk = edgeDensity >= EDGE_DENSITY_MIN;
        setMetric('design', designOk ? 'pass' : 'fail');

        if (!designOk) {
          await wait(260);
          shakeReject('لا يمكن تمييز تصميم أو كتابة واضحة في الصورة. الرجاء رفع صورة تحتوي تصميماً أو نصاً واضحاً.');
          URL.revokeObjectURL(url);
          return;
        }

        await wait(200);

        const outDataUrl = buildOutputDataUrl(img, OUTPUT_MAX_DIM);
previewImg.src = outDataUrl;
hiddenData.value = outDataUrl;

dz.classList.remove('analyzing');
dz.classList.add('accepted');

        if (window.showToast) window.showToast('تم قبول صورة التصميم بنجاح.', 'جودة HD مؤكدة', 'ok');
      } catch (err) {
        shakeReject('تعذّر تحليل الصورة. حاول برفع صورة أخرى.');
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    img.onerror = () => {
      shakeReject('تعذّر فتح الصورة. حاول برفع ملف آخر.');
      URL.revokeObjectURL(url);
    };

    img.src = url;
  }

  function drawSample(img, maxDim) {
    const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const sw = Math.max(1, Math.round(img.naturalWidth * ratio));
    const sh = Math.max(1, Math.round(img.naturalHeight * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = sw; canvas.height = sh;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, sw, sh);
    return { ctx, sw, sh };
  }

  function toGrayscale(ctx, w, h) {
    const { data } = ctx.getImageData(0, 0, w, h);
    const gray = new Float32Array(w * h);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      gray[p] = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    }
    return gray;
  }

  function laplacianVariance(gray, w, h) {
    let sum = 0, sumSq = 0, count = 0;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w, rowUp = row - w, rowDown = row + w;
      for (let x = 1; x < w - 1; x++) {
        const lap =
          gray[rowUp + x] + gray[rowDown + x] +
          gray[row + x - 1] + gray[row + x + 1] -
          4 * gray[row + x];
        sum += lap; sumSq += lap * lap; count++;
      }
    }
    if (!count) return 0;
    const mean = sum / count;
    return (sumSq / count) - (mean * mean);
  }

  function sobelEdgeDensity(gray, w, h) {
    let edgeCount = 0, total = 0;
    const threshold = 60;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w, rowUp = row - w, rowDown = row + w;
      for (let x = 1; x < w - 1; x++) {
        const gx =
          -gray[rowUp + x - 1] + gray[rowUp + x + 1] +
          -2 * gray[row + x - 1] + 2 * gray[row + x + 1] +
          -gray[rowDown + x - 1] + gray[rowDown + x + 1];
        const gy =
          -gray[rowUp + x - 1] - 2 * gray[rowUp + x] - gray[rowUp + x + 1] +
          gray[rowDown + x - 1] + 2 * gray[rowDown + x] + gray[rowDown + x + 1];
        const mag = Math.sqrt(gx * gx + gy * gy);
        if (mag > threshold) edgeCount++;
        total++;
      }
    }
    return total ? edgeCount / total : 0;
  }

  function buildOutputDataUrl(img, maxDim) {
    const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  }

  resetMetrics();
})();


/* ── Pull-to-Refresh ── */
(function(){
  var THRESH=75;
  var el=document.getElementById('ptr-wrap');
  var sh=el.querySelector('.ptr-shape');
  var tx=el.querySelector('.ptr-text');
  var sy=0,raw=0,on=false,busy=false,raf=null;
  function resist(y){
    if(y<=50)return y*0.65;
    if(y<=120)return 50*0.65+(y-50)*0.40;
    return 50*0.65+70*0.40+(y-120)*0.20;
  }
  function lerp(a,b,t){return a+(b-a)*t;}
  function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v));}
  function morph(p){
    p=clamp(p,0,1.6);
    var w,h,br;
    if(p<0.28){var t=p/0.28,s=Math.round(lerp(16,19,t));w=s;h=s;br=(s/2)+'px';}
    else if(p<0.66){var t=(p-0.28)/0.38;w=18;h=Math.round(lerp(19,108,t));br='9px';}
    else{var t2=clamp((p-0.66)/0.54,0,1);w=18;h=Math.round(lerp(108,158,t2));br='9px';}
    sh.style.width=w+'px';sh.style.height=h+'px';sh.style.borderRadius=br;
  }
  function frame(){
    var vis=resist(raw),p=vis/THRESH;
    morph(p);sh.style.opacity=vis>3?'1':'0';
    if(p>=0.30){tx.style.opacity='1';tx.textContent=vis>=THRESH?'Release to refresh':'Pull down to refresh';}
    else{tx.style.opacity='0';}
    raf=null;
  }
  document.addEventListener('touchstart',function(e){if(busy||window.scrollY>0)return;sy=e.touches[0].clientY;on=true;raw=0;},{passive:true});
document.addEventListener('touchmove',function(e){if(on&&raw>0&&!busy)e.preventDefault();},{passive:false});
  document.addEventListener('touchmove',function(e){if(!on||busy)return;raw=Math.max(e.touches[0].clientY-sy-20,0);if(raw>0&&!raf)raf=requestAnimationFrame(frame);},{passive:true});
  document.addEventListener('touchend',function(){if(!on||busy)return;on=false;if(raf){cancelAnimationFrame(raf);raf=null;}resist(raw)>=THRESH?doRefresh():reset();raw=0;});
  function reset(){sh.style.transition='width .38s cubic-bezier(.22,1,.36,1),height .38s cubic-bezier(.22,1,.36,1),border-radius .35s ease,opacity .22s ease';sh.style.width='16px';sh.style.height='16px';sh.style.borderRadius='8px';sh.style.opacity='0';tx.style.opacity='0';tx.textContent='Pull down to refresh';setTimeout(function(){sh.style.transition='';},450);}
  function doRefresh(){busy=true;sh.style.transition='all .28s cubic-bezier(.22,1,.36,1)';sh.style.width='24px';sh.style.height='24px';sh.style.borderRadius='12px';sh.style.opacity='1';tx.textContent='Refreshing...';tx.style.opacity='1';el.classList.add('ptr-active');setTimeout(function(){location.reload();},1500);}
})();
function lwCopyPrompt() {
  const text = lwUsingHiddenPrompt ? LW_PROMPT_HIDDEN : LW_PROMPT_VISIBLE;
  const btn   = document.getElementById('lwCopyBtn');
  const label = document.getElementById('lwCopyLabel');
  const finish = () => {
    btn.classList.add('copied');
    label.textContent = 'تم ✓';
    setTimeout(() => { btn.classList.remove('copied'); label.textContent = 'نسخ'; }, 2600);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(finish).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove(); finish();
    });
  } else {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove(); finish();
  }
}
