/* كتالوج ZAKVELA: تنسيق الوحدات فقط — كل مسؤولية في وحدتها تحت modules/.
   التواصل العابر للوحدات عبر عقد events.js حصراً، بلا window globals.
   البيضة وضغطة السعر المطولة تُحمَّلان كسولاً عند الحاجة. */
import { hideToast } from './modules/toast.js?v=473e0489';
import { createSheet } from './modules/sheet.js?v=44ef0d9d';
import './modules/design-upload.js?v=a0917506';
import { createSlider } from './modules/slider.js?v=08bda497';
import { createOrder } from './modules/order.js?v=c6c00116';
import { createDelivery } from './modules/delivery.js?v=4b4f6eeb';
import { createMultiPicker } from './modules/multi-picker.js?v=56cf042f';
import { createPriceDisplay } from './modules/price-display.js?v=af97d955';
import { CatalogEvents, emitCatalogEvent } from './modules/events.js?v=65af0e83';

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
const delivery = createDelivery({ ui, openSheet, overlay });
const { showSlide, goToSize, renderSizeCarousel } = createSlider(ui);
const picker = createMultiPicker();
const { updatePriceDisplay } = createPriceDisplay({ ui });

/* ── QTY ── */
function changeQty(delta) {
  let val = parseInt(ui.fQty.value, 10); if (isNaN(val)) val = 1;
  val = clamp(val + delta, 1, 10); ui.fQty.value = String(val); ui.qtyNum.textContent = String(val);
  ui.qtyNum.classList.remove('bump-up', 'bump-down'); void ui.qtyNum.offsetWidth;
  ui.qtyNum.classList.add(delta > 0 ? 'bump-up' : 'bump-down');
  picker.buildPicker(val);
  updatePriceDisplay(val);
}

const { submitOrder, resetForm } = createOrder({
  ui,
  wilayaTriggerText: delivery.wilayaTriggerText,
  regionTriggerText: delivery.regionTriggerText,
  regionTrigger: delivery.regionTrigger,
  hideDeliveryPrice: delivery.hideDeliveryPrice,
  setDeliveryMode: delivery.setDeliveryMode,
  buildPicker: picker.buildPicker,
  updatePriceDisplay,
  showSlide, goToSize,
  getSelectedDeliveryPrice: delivery.getSelectedDeliveryPrice,
  getItemSpecs: picker.getItemSpecs,
});

/* ── تحميل كسول: البيضة المخفية ──
   تُحمَّل عند الاقتراب من العلامة أو أول ضغطة عليها؛ الضغطة الأولى نفسها
   تُمرَّر للوحدة بعد تحميلها فلا تضيع بداية الضغطة المطولة. */
let eggApi = null;
let eggLoading = null;
let eggHeld = false;
function loadEgg() {
  if (!eggLoading) {
    eggLoading = import('./modules/egg.js?v=7785bf93').then(m => {
      eggApi = m.initEgg();
      return eggApi;
    });
  }
  return eggLoading;
}
const brandMark = $('brandMark');
if (brandMark) {
  brandMark.addEventListener('pointerenter', loadEgg);
  const shimHold = e => {
    if (eggApi) return; // الوحدة محمّلة وتدير الضغطة بنفسها
    e.preventDefault();
    eggHeld = true;
    loadEgg().then(api => { if (eggHeld) api.startHold(e); });
  };
  brandMark.addEventListener('mousedown', shimHold);
  brandMark.addEventListener('touchstart', shimHold, { passive: false });
  const releaseHold = () => { eggHeld = false; };
  window.addEventListener('mouseup', releaseHold);
  window.addEventListener('touchcancel', releaseHold);
}

/* ── تحميل كسول: ضغطة شريط السعر المطولة ──
   تُحمَّل عند اقتراب الشريط من الشاشة، قبل أن يتمكن الزبون من ضغطه. */
const priceBand = document.querySelector('.price-band');
if (priceBand) {
  const priceIo = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) {
      priceIo.disconnect();
      import('./modules/price-longpress.js?v=61303308').then(m => m.initPriceLongpress());
    }
  }, { rootMargin: '200px' });
  priceIo.observe(priceBand);
}

/* ── INIT ── */
const ACTIONS = {
  'qty-down': () => changeQty(-1),
  'qty-up': () => changeQty(1),
  'submit-order': () => submitOrder(),
  'reset-form': () => resetForm(),
  // إن لم تُحمَّل البيضة بعد فلا طبقة ظاهرة أصلاً ليُغلقها الطلب
  'close-egg': () => emitCatalogEvent(CatalogEvents.EGG_CLOSE_REQUEST),
  'hide-toast': () => hideToast(),
};
document.querySelectorAll('[data-action]').forEach(el => {
  el.addEventListener('click', () => ACTIONS[el.dataset.action]?.());
});
showSlide(0, false);
goToSize(0, false);
updatePriceDisplay(1);
delivery.setDeliveryMode('desk');
delivery.refreshRegionAvailability();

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
