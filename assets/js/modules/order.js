/* نظام الطلب: المعرف، الإرسال، حالات النجاح/الفشل/المهلة، وإعادة التعيين. */
import { state } from './state.js?v=96355c04';
import { showToast } from './toast.js?v=473e0489';
import { getStudio } from './events.js?v=65af0e83';
import { ORDER_API, SOFT_WAIT_MS, HARD_TIMEOUT_MS, waitForOrderSettlement } from './order-api.js?v=3ce0b582';

/* محرك ماء زر الإرسال وصوته يُحمَّلان كسولاً عند أول إرسال فعلي،
   فلا يدخلان في التحميل الأول للصفحة. */
let waterApi = null;
let soundApi = null;
async function loadSubmitFx() {
  if (!waterApi) {
    const [water, sound] = await Promise.all([
      import('./water.js?v=e940d31f'),
      import('./sound.js?v=b232102b'),
    ]);
    waterApi = water;
    soundApi = sound.zvSound;
  }
  return waterApi;
}

const ORDER_ID_KEY = 'zakvela_order_id_v1';

export function createOrder(deps) {
  const { ui, wilayaTriggerText, regionTriggerText, regionTrigger,
    hideDeliveryPrice, setDeliveryMode, buildPicker, updatePriceDisplay,
    showSlide, goToSize, getSelectedDeliveryPrice } = deps;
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
    // الصوت محمّل حتماً هنا: لا نجاح بلا إرسال، والإرسال يحمّله أولاً
    soundApi.stopWaterLoop();
    soundApi.playWaveCrash();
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
    if (!/^(\+213|0)(5|6|7)\d{8}$/.test(phone.replace(/[\s-]/g, ''))) {
      showToast('رقم الهاتف غير صحيح، اكتبه بصيغة 05xxxxxxxx.', 'رقم غير صحيح', 'error');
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
    let studio;
    try {
      studio = getStudio();
    } catch {
      // كسر ربط صريح لا صامت: الاستوديو جزء من الصفحة ويجب أن يسجّل نفسه
      showToast('تعذّر تجهيز التصميم، أعد تحميل الصفحة وحاول مجدداً.', 'خطأ', 'error');
      submitLock = false;
      return;
    }
    const _tdzStatus = studio.designStatus();
    if (_tdzStatus.needsSave && !_tdzStatus.isSaved) {
      showToast('لا تنس حفظ تصميمك قبل المتابعة', 'على مهلك', 'warn');
      submitLock = false;
      return;
    }
    const textDesignImage = await studio.getTextDesignImage();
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
      (await loadSubmitFx()).startSubmitWater(btn);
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
  items: deps.getItemSpecs().length > 0 ? deps.getItemSpecs() : null,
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

      if (res.status === 400) {
        const fieldNames = { phone: 'رقم الهاتف', name: 'الاسم', city: 'الولاية', notes: 'الملاحظات', qty: 'الكمية' };
        const bad = (data?.fields || []).map(f => fieldNames[f] || f).join('، ');
        showToast(bad ? `تحقق من: ${bad}.` : 'بيانات الطلب غير صحيحة، راجعها وحاول مجدداً.', 'بيانات غير صحيحة', 'error');
        return;
      }
      await resolveAfterUncertainOutcome(orderId);
    } catch {
      await resolveAfterUncertainOutcome(orderId);
    } finally {
      clearTimeout(timer);
      clearTimeout(softNoticeTimer);

      if (btn) {
        waterApi?.stopSubmitWater(btn);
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

    if (ui.submitBtn)  waterApi?.stopSubmitWater(ui.submitBtn);
    if (ui.formWrap)   ui.formWrap.style.display = '';
    if (ui.successMsg) ui.successMsg.classList.remove('show');
  }

  return { submitOrder, resetForm };
}
