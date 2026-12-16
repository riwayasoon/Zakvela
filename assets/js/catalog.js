/* كتالوج ZAKVELA: تنسيق الوحدات فقط — كل مسؤولية في وحدتها تحت modules/.
   التواصل العابر للوحدات عبر عقد events.js حصراً، بلا window globals.
   البيضة وضغطة السعر المطولة تُحمَّلان كسولاً عند الحاجة. */
import { hideToast } from './modules/toast.js?v=473e0489';
import { createSheet } from './modules/sheet.js?v=1d39b3de';
import './modules/design-upload.js?v=31ccd510';
import { createSlider } from './modules/slider.js?v=f4a3a185';
import { createOrder } from './modules/order.js?v=f1795737';
import { createDelivery } from './modules/delivery.js?v=ed62e00d';
import { createMultiPicker } from './modules/multi-picker.js?v=3b6006c7';
import { createPriceDisplay } from './modules/price-display.js?v=42ec6d40';
import { CatalogEvents, emitCatalogEvent, onCatalogEvent } from './modules/events.js?v=e868ce64';
import { MAX_QTY } from './modules/pricing.js?v=48467933';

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

const { openSheet, refreshItems: refreshSheetItems, overlay, sheetSearch } = createSheet();
const delivery = createDelivery({ ui, openSheet, overlay });
const { showSlide, goToSize, renderSizeCarousel } = createSlider(ui);
const picker = createMultiPicker();
const { updatePriceDisplay, getPriceQuote } = createPriceDisplay({ ui });

/* ── QTY ── */
function changeQty(delta) {
  let val = parseInt(ui.fQty.value, 10); if (isNaN(val)) val = 1;
  val = clamp(val + delta, 1, MAX_QTY); // سقف موحّد مع الخلفية
  ui.fQty.value = String(val); ui.qtyNum.textContent = String(val);
  ui.qtyNum.classList.remove('bump-up', 'bump-down'); void ui.qtyNum.offsetWidth;
  ui.qtyNum.classList.add(delta > 0 ? 'bump-up' : 'bump-down');
  picker.buildPicker(val);
  updatePriceDisplay(val);
}

/* تحميل الاستوديو كسولاً (~33KB): عند اقتراب قسمه من الشاشة أو أول
   تفاعل داخله، ويُنتظر حتماً قبل الإرسال عبر ensureStudio. عقد الأحداث
   يعيد آخر لون/رفع للمشترك المتأخر، وتهيئة الاستوديو تقرأ النص الحالي،
   فلا يضيع تفاعل سبق التحميل. بديل مرفوض: إبقاؤه فورياً (كلفة تحميل
   على كل زائر) أو تحميله عند الإرسال فقط (تفاعل بلا مستمعين). */
let studioLoading = null;
function loadStudio() {
  if (!studioLoading) {
    studioLoading = import('./catalog-studio.js?v=bc18ac5d').catch(err => {
      studioLoading = null; // فشل شبكة: أعد المحاولة عند الطلب التالي
      throw err;
    });
  }
  return studioLoading;
}
const studioSection = document.querySelector('.tdz-section');
if (studioSection) {
  const studioIo = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) {
      studioIo.disconnect();
      loadStudio().catch(() => {});
    }
  }, { rootMargin: '600px' });
  studioIo.observe(studioSection);
  studioSection.addEventListener('focusin', () => loadStudio().catch(() => {}), { once: true });
  // رفع تصميم قبل الوصول للاستوديو يجب أن يُظهر مفتاح الطبقة فوراً كما
  // قبل التحميل الكسول — الرفع نفسه إشارة تحميل
  onCatalogEvent(CatalogEvents.DESIGN_UPLOAD_CHANGED, ({ hasImage }) => {
    if (hasImage) loadStudio().catch(() => {});
  });
  studioSection.addEventListener('pointerdown', () => loadStudio().catch(() => {}), { once: true });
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
  isValidRegion: delivery.isValidRegion,
  getPriceQuote,
  getItemSpecs: picker.getItemSpecs,
  ensureStudio: loadStudio,
});

/* ── تحميل كسول: البيضة المخفية ──
   تُحمَّل عند الاقتراب من العلامة أو أول ضغطة عليها؛ الضغطة الأولى نفسها
   تُمرَّر للوحدة بعد تحميلها فلا تضيع بداية الضغطة المطولة. */
let eggApi = null;
let eggLoading = null;
let eggHeld = false;
function loadEgg() {
  if (!eggLoading) {
    eggLoading = import('./modules/egg.js?v=1879f6c8').then(m => {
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
  brandMark.addEventListener('pointerdown', shimHold);
  brandMark.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
  const releaseHold = () => { eggHeld = false; };
  window.addEventListener('pointerup', releaseHold);
  window.addEventListener('pointercancel', releaseHold);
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
    refreshSheetItems('');
  });
}

// إظهار/إخفاء زر المسح عند الكتابة
sheetSearch.addEventListener('input', () => {
  refreshSheetItems(sheetSearch.value);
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
