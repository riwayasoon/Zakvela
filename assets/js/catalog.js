import { DZ_REGIONS, DELIVERY_PRICES } from './modules/data.js';
import { zvSound } from './modules/sound.js';
import { showToast, hideToast } from './modules/toast.js';
import { BASE_PRICE, BASE_PRICE_OLD, getDiscountByQty, roundPrice } from './modules/pricing.js';
import { ORDER_API, SOFT_WAIT_MS, HARD_TIMEOUT_MS, waitForOrderSettlement } from './modules/order-api.js';
import { state } from './modules/state.js';
import { createSheet } from './modules/sheet.js';
import { startSubmitWater, stopSubmitWater } from './modules/water.js';
import './modules/copy-guard.js';
import './modules/price-longpress.js';
import './modules/design-upload.js';

window.showToast = showToast;
window.zvSound = zvSound;
window.hideToast = hideToast;

(() => {
'use strict';

const ORDER_ID_KEY = 'zakvela_order_id_v1';
const COLORS = ['أبيض','أسود'];
const DOTS   = ['white','black'];
const SIZES  = ['M','L','XL','XXL'];
const SIZE_STEP = 150;

const $ = id => document.getElementById(id);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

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


const { openSheet, renderSheetItems, overlay, sheetSearch } = createSheet();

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
  } catch {}
  return makeFallbackUuid();
}

function ensureOrderId() {
  let id = '';
  try {
    id = sessionStorage.getItem(ORDER_ID_KEY) || '';
  } catch {
    id = '';
  }

  if (!id) {
    id = generateOrderId();
    try {
      sessionStorage.setItem(ORDER_ID_KEY, id);
    } catch {}
  }

  return id;
}

function clearOrderId() {
  try {
    sessionStorage.removeItem(ORDER_ID_KEY);
  } catch {}
}



ensureOrderId();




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

  state.slide = wrapToArrayIndex(index, ui.slides.length);

  for (let i = 0; i < ui.slides.length; i++) {
    const slide = ui.slides[i];
    const active = i === state.slide;

    slide.style.transition = animate ? 'opacity .45s ease' : 'none';
    slide.style.opacity = active ? '1' : '0';
    slide.style.pointerEvents = active ? 'auto' : 'none';
  }

  if (ui.thumbs && ui.thumbs.length) {
    ui.thumbs.forEach((thumb, i) => {
      thumb.classList.toggle('active', i === state.slide);
    });
  }

  updateColorState(state.slide);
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

  if (dx > 40 && state.slide < lastIndex) {
    const targetSlide = state.slide + 1;
    triggerSlideInk(1, targetSlide);
    showSlide(targetSlide, true);
  } else if (dx < -40 && state.slide > 0) {
    const targetSlide = state.slide - 1;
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
  let rel = wrapToArrayIndex(i - state.size, sizeItems.length);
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

  updateSizeState(state.size);
}

function goToSize(index, animate = true) {
  state.size = wrapToArrayIndex(index, SIZES.length);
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
    goToSize(state.size + clampedSteps, true);
  } else {
    goToSize(state.size, true);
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
      color: state.slide === 0 ? 'white' : 'black',
      size: SIZES[state.size],
      applyDesign: false
    };

    itemSpecs.push(spec);
    fragment.appendChild(createPickerCard(spec, i));
  }

  picker.appendChild(fragment);
}
/* ── PRICE SYSTEM ── */

function updatePriceDisplay(qty) {
  if (!ui.priceAmount) return;

  const discount    = getDiscountByQty(qty);
  const unitPrice   = roundPrice(BASE_PRICE * (1 - discount / 100));
  const surcharge   = state.designSurcharge || 0;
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
      if (state.designBreakdown.text) {
        const t = state.designBreakdown.text;
        const areaTxt = t.areaCm2 ? ` (${t.areaCm2} سم²)` : '';
        parts.push(`نص${areaTxt} +${t.price} دج`);
      }
      if (state.designBreakdown.image) {
        const im = state.designBreakdown.image;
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
  state.designSurcharge = Math.max(0, Math.round(amount || 0));
  state.designBreakdown = breakdown || { text: null, image: null };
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
  if (state.deliveryMode === 'home') return info.home ?? null;
  return info.desk ?? info.home ?? null;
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
    if (state.deliveryMode === 'home' && !region) {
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
    const city    = state.deliveryMode === 'home' ? `${wilaya} - ${region}` : wilaya;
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
  deliveryMode: state.deliveryMode,
  deliveryPrice,
  designSurcharge: state.designSurcharge,
  items: itemSpecs.length > 0 ? itemSpecs : null,
  designImage,
  textDesignImage
})
      });

      let data = {};
      try {
        data = await res.json();
      } catch {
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
    } catch {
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

    state.slide = 0;
    state.size  = 0;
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
  const ACTIONS = {
    'qty-down': () => changeQty(-1),
    'qty-up': () => changeQty(1),
    'submit-order': () => submitOrder(),
    'reset-form': () => resetForm(),
    'close-egg': () => window.closeEgg?.(),
    'hide-toast': () => hideToast(),
  };
  document.querySelectorAll('[data-action]').forEach(el => {
    el.addEventListener('click', () => ACTIONS[el.dataset.action]?.());
  });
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

