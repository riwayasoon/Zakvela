/* نظام الطلب: المعرف، الإرسال، حالات النجاح/الفشل/المهلة، وإعادة التعيين.
   عقد الحالة: جسم الرد يُقرأ مهما كان رمز HTTP؛ failed نهائية فوراً برسالة
   صريحة ومعرّف جديد للمحاولة التالية؛ النتيجة غير المؤكدة تُحفظ معرّفاً
   فقط في localStorage ويُستأنف تأكيدها عند العودة؛ تعديل بعد مهلة لا
   يُبتلع في نتيجة الطلب الأول. */
import { state } from './state.js?v=9f42800c';
import { showToast } from './toast.js?v=473e0489';
import { CatalogEvents, emitCatalogEvent, getStudio } from './events.js?v=e868ce64';
import { ORDER_API, SOFT_WAIT_MS, HARD_TIMEOUT_MS, fetchOrderStatus, fetchWithTimeout, waitForOrderSettlement } from './order-api.js?v=d93cddfb';
import { MAX_QTY, NAME_MAX_LENGTH, NOTES_MAX_LENGTH } from './pricing.js?v=48467933';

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
const PENDING_KEY = 'zakvela_pending_order_v1'; // معرّف + وقت فقط، لا بيانات شخصية
const FINGERPRINT_KEY = 'zakvela_order_fingerprint_v1';
const PENDING_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_DESIGN_IMAGE_BYTES = 1.6 * 1024 * 1024;
const MAX_TEXT_IMAGE_BYTES = 2.1 * 1024 * 1024;

/* رسالة عربية لكل رمز خطأ معروف من الخادم — لا رموز إنجليزية خام للزبون */
const ERROR_MESSAGES = {
  INVALID_PRICING: 'تعذّر التحقق من سعر التصميم. أعد حفظ التصميم وحاول مجدداً.',
  INVALID_ATTACHMENT: 'صورة التصميم غير صالحة أو كبيرة جداً. أعد رفعها بصورة أوضح وأصغر حجماً.',
  PAYLOAD_TOO_LARGE: 'حجم الطلب كبير جداً بسبب الصور. صغّر صورة التصميم وحاول مجدداً.',
  TOO_MANY_REQUESTS: 'محاولات كثيرة في وقت قصير. انتظر قليلاً ثم حاول مجدداً.',
  SERVER_BUSY: 'الخادم مشغول حالياً. انتظر لحظات وحاول مجدداً.',
  ORDER_STORE_UNAVAILABLE: 'تعذّر الوصول إلى سجل الطلبات حالياً. حاول بعد قليل.',
  MISSING_BOT_CONFIG: 'خدمة الطلبات غير مهيأة حالياً. حاول لاحقاً.',
  BUILD_ERROR: 'تعذّر تجهيز طلبك على الخادم. حاول مجدداً.',
  SERVER_ERROR: 'حدث خطأ على الخادم أثناء معالجة طلبك.',
  TELEGRAM_SEND_FAILED: 'تعذّر إرسال طلبك إلى فريقنا. لم يُستلم الطلب — حاول مجدداً.',
  TELEGRAM_TIMEOUT: 'انتهت مهلة إرسال طلبك إلى فريقنا. لم يتأكد الاستلام.',
  TELEGRAM_IMAGE_FAILED: 'تعذّر إرسال صورة التصميم مع طلبك.',
  ORDER_FAILED: 'لم يُستلم طلبك. حاول مجدداً.',
  ORDER_NOT_FOUND: 'لم نجد سجلاً لهذا الطلب بعد.',
  MISSING_REQUIRED_FIELDS: 'بعض الحقول المطلوبة ناقصة.',
  INVALID_FIELDS: 'بعض بيانات الطلب غير صحيحة.',
  INVALID_JSON: 'تعذّرت قراءة بيانات الطلب. أعد المحاولة.',
  MISSING_ORDER_ID: 'تعذّر تجهيز معرّف الطلب. أعد تحميل الصفحة وحاول مجدداً.',
  CORS_NOT_ALLOWED: 'تعذّر إرسال الطلب من هذه الصفحة.',
  NOT_FOUND: 'خدمة الطلبات غير متاحة حالياً.',
};

const FIELD_NAMES = {
  name: 'الاسم الكامل', phone: 'رقم الهاتف', city: 'الولاية', wilaya: 'الولاية',
  region: 'المنطقة / البلدية', notes: 'الملاحظات', qty: 'الكمية',
  color: 'اللون', size: 'المقاس', deliveryMode: 'طريقة التوصيل',
  deliveryPrice: 'سعر التوصيل', items: 'القطع الإضافية', orderId: 'معرّف الطلب',
  productId: 'المنتج', designSurcharge: 'رسم التصميم',
  designImage: 'صورة التصميم المرفوعة', textDesignImage: 'صورة تصميم الاستوديو',
};

function errorMessage(data, httpStatus) {
  if (data?.error && ERROR_MESSAGES[data.error]) return ERROR_MESSAGES[data.error];
  if (httpStatus === 413) return ERROR_MESSAGES.PAYLOAD_TOO_LARGE;
  if (httpStatus === 429) return ERROR_MESSAGES.TOO_MANY_REQUESTS;
  if (httpStatus === 503) return 'الخدمة غير متاحة مؤقتاً. حاول بعد قليل.';
  if (httpStatus >= 500) return 'حدث خطأ على الخادم. حاول مجدداً بعد قليل.';
  if (httpStatus === 400) return 'بيانات الطلب غير صحيحة، راجعها وحاول مجدداً.';
  return 'تعذّر إتمام الطلب. حاول مجدداً.';
}

function dataUrlBytes(dataUrl) {
  if (!dataUrl) return 0;
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.floor(b64.length * 3 / 4);
}

/* تأكيد الخادم السعري: يقبل الشكل المسطح أو المتداخل تحت pricing/amounts */
function serverAmounts(data) {
  const src = data?.pricing || data?.amounts || data || {};
  const num = v => (v === null || v === undefined || Number.isNaN(Number(v)) ? null : Math.round(Number(v)));
  return {
    grandTotal: num(src.grandTotal ?? src.total),
    subtotal: num(src.subtotal),
    deliveryPrice: num(src.deliveryPrice),
  };
}

export function createOrder(deps) {
  const { ui, wilayaTriggerText, regionTriggerText, regionTrigger,
    hideDeliveryPrice, setDeliveryMode, buildPicker, updatePriceDisplay,
    showSlide, goToSize, getSelectedDeliveryPrice } = deps;
  let submitLock = false;
  let resuming = false;

  /* ── ORDER ID / PENDING ── */
  function generateOrderId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
      }
    } catch {}
    return `order-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }

  function storeOrderId(id) {
    try { sessionStorage.setItem(ORDER_ID_KEY, id); } catch {}
  }

  function ensureOrderId() {
    let id = '';
    try { id = sessionStorage.getItem(ORDER_ID_KEY) || ''; } catch {}
    if (!id) {
      id = generateOrderId();
      storeOrderId(id);
    }
    return id;
  }

  /* معرّف جديد فوراً بعد أي نتيجة نهائية (نجاح/فشل) — إعادة المحاولة
     بالمعرّف نفسه تصطدم بالسجل النهائي ولا تُرسل شيئاً جديداً */
  function rotateOrderId() {
    const id = generateOrderId();
    storeOrderId(id);
    try { sessionStorage.removeItem(FINGERPRINT_KEY); } catch {}
    return id;
  }

  function readPending() {
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      if (!raw) return null;
      const pending = JSON.parse(raw);
      if (!pending?.orderId) return null;
      if (pending.at && Date.now() - pending.at > PENDING_MAX_AGE_MS) {
        localStorage.removeItem(PENDING_KEY);
        return null;
      }
      return pending;
    } catch {
      return null;
    }
  }

  function savePending(orderId) {
    try {
      localStorage.setItem(PENDING_KEY, JSON.stringify({ orderId, at: Date.now() }));
    } catch {}
  }

  function clearPending() {
    try { localStorage.removeItem(PENDING_KEY); } catch {}
  }

  function payloadFingerprint(payload) {
    const { designImage, textDesignImage, ...rest } = payload;
    delete rest.orderId;
    const text = JSON.stringify({
      ...rest,
      designImage: designImage ? `${designImage.length}:${designImage.slice(-64)}` : null,
      textDesignImage: textDesignImage ? `${textDesignImage.length}:${textDesignImage.slice(-64)}` : null,
    });
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
    return String(hash);
  }

  /* ── UI STATES ── */
  function showSuccessUI({ quote = null, amounts = null, duplicate = false } = {}) {
    soundApi?.stopWaterLoop();
    soundApi?.playWaveCrash();
    if (ui.formWrap) ui.formWrap.style.display = 'none';
    if (ui.successMsg) ui.successMsg.classList.add('show');

    const detail = document.getElementById('successDetail');
    const serverTotal = amounts?.grandTotal ?? null;
    const expectedTotal = quote?.grandTotal ?? null;
    if (detail) {
      if (serverTotal !== null) {
        detail.textContent = `المجموع المؤكد شامل التوصيل: ${serverTotal.toLocaleString('ar-DZ')} دج عند الاستلام. سنتواصل معك قريباً لتأكيد الطلب.`;
      } else if (expectedTotal !== null) {
        detail.textContent = `المجموع شامل التوصيل: ${expectedTotal.toLocaleString('ar-DZ')} دج عند الاستلام. سنتواصل معك قريباً لتأكيد الطلب.`;
      } else {
        detail.textContent = 'سنتواصل معك قريباً لتأكيد الطلب.';
      }
    }
    if (serverTotal !== null && expectedTotal !== null && serverTotal !== expectedTotal) {
      // انحراف سعري لا يمر صامتاً: مبلغ الخادم هو المعتمد ويُقال صراحة
      showToast(
        `تم استلام الطلب، لكن المجموع المؤكد من الخادم (${serverTotal.toLocaleString('ar-DZ')} دج) يختلف عن المعروض (${expectedTotal.toLocaleString('ar-DZ')} دج). المبلغ المؤكد هو المعتمد عند الاستلام.`,
        'تنبيه سعري', 'warn');
    } else {
      showToast(
        duplicate ? 'طلبك مستلم من قبل، لا حاجة لإرساله مجدداً.' : 'تم استلام الطلب بنجاح.',
        'تم الإرسال', 'ok');
    }
  }

  function showFailedUI(data, httpStatus) {
    showToast(
      `${errorMessage(data, httpStatus)} يمكنك إعادة المحاولة الآن.`,
      'لم يُستلم الطلب', 'error');
  }

  function showTimeoutUI() {
    showToast(
      'جارٍ التأكيد: لم يصل تأكيد نهائي بعد. لا ترسل طلباً مكرراً — سنستأنف التأكيد تلقائياً عند عودتك إلى الصفحة، وإن عدّلت الطلب سنخبرك قبل أي إرسال جديد.',
      'جارٍ التأكيد', 'warn');
  }

  /* نتيجة نهائية واحدة تتعامل معها كل المسارات (إرسال/استطلاع/استئناف) */
  function settleFinal(result, quote) {
    if (result.state === 'success') {
      clearPending();
      rotateOrderId();
      showSuccessUI({ quote, amounts: serverAmounts(result.data), duplicate: !!result.data?.duplicate });
      return true;
    }
    if (result.state === 'failed') {
      clearPending();
      rotateOrderId();
      showFailedUI(result.data, result.httpStatus);
      return false;
    }
    showTimeoutUI(); // المعلّق يبقى محفوظاً للاستئناف
    return false;
  }

  async function resolveAfterUncertainOutcome(orderId, quote) {
    let notified = false;
    const result = await waitForOrderSettlement(orderId, {
      onWaiting(elapsedMs) {
        if (!notified && elapsedMs >= 8000) {
          notified = true;
          showToast('جارٍ التأكيد من الخادم، انتظر قليلاً ولا تغلق الصفحة.', 'جارٍ التأكيد', 'warn');
        }
      },
    });
    return settleFinal(result, quote);
  }

  /* استئناف طلب معلّق عند فتح الصفحة: معرّف فقط، بلا أي بيانات شخصية */
  async function resumePendingOrder() {
    const pending = readPending();
    if (!pending) return;
    storeOrderId(pending.orderId);
    resuming = true;
    showToast('جارٍ تأكيد طلب سابق لم يصل تأكيده النهائي...', 'جارٍ التأكيد', 'warn');
    try {
      const quote = deps.getPriceQuote ? deps.getPriceQuote() : null;
      await resolveAfterUncertainOutcome(pending.orderId, quote);
    } finally {
      resuming = false;
    }
  }

  /* ── SUBMIT ── */
  async function submitOrder() {
    if (submitLock) return;
    if (resuming) {
      showToast('جارٍ تأكيد طلبك السابق، انتظر لحظات قبل إرسال جديد.', 'جارٍ التأكيد', 'warn');
      return;
    }
    submitLock = true;
    const btn = ui.submitBtn;
    const btnLabel = btn?.querySelector('.submit-btn-label span') || null;
    const oldText = btnLabel?.textContent || '';
    let softNoticeTimer = null;

    try {
      const name = ui.fName?.value.trim() || '';
      const phone = ui.fPhone?.value.trim() || '';
      const color = ui.fColor?.value || '';
      const size = ui.sizeCurrent?.textContent || 'M';
      const qty = Math.trunc(Number(ui.fQty?.value)) || 0;
      const wilaya = ui.fWilaya?.value || '';
      const region = ui.fRegion?.value || '';
      const notes = ui.fNotes?.value.trim() || '';
      const deliveryPrice = getSelectedDeliveryPrice();
      const designImage = document.getElementById('fDesignImage')?.value || null;

      const reject = (message, title, field) => {
        showToast(message, title, 'error');
        field?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        return false;
      };

      if (!name || !phone) return reject('الرجاء ملء الاسم ورقم الهاتف.', 'حقول مطلوبة', !name ? ui.fName : ui.fPhone);
      if (name.length > NAME_MAX_LENGTH) {
        return reject(`الاسم طويل جداً: الحد الأقصى ${NAME_MAX_LENGTH} حرفاً.`, 'الاسم طويل', ui.fName);
      }
      if (!/^(\+213|0)(5|6|7)\d{8}$/.test(phone.replace(/[\s-]/g, ''))) {
        return reject('رقم الهاتف غير صحيح. اكتبه بصيغة 05 أو 06 أو 07 متبوعة بثمانية أرقام، أو +213 ثم الرقم.', 'رقم غير صحيح', ui.fPhone);
      }
      if (notes.length > NOTES_MAX_LENGTH) {
        return reject(`الملاحظات طويلة جداً: الحد الأقصى ${NOTES_MAX_LENGTH} حرفاً.`, 'الملاحظات طويلة', ui.fNotes);
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
        return reject(`الكمية يجب أن تكون بين 1 و${MAX_QTY}.`, 'كمية غير صحيحة');
      }
      if (!wilaya) return reject('الرجاء اختيار الولاية.', 'بيانات الموقع ناقصة', document.getElementById('wilayaTrigger'));
      if (state.deliveryMode === 'home') {
        if (!region) return reject('الرجاء اختيار المنطقة / البلدية للتوصيل إلى المنزل.', 'بيانات الموقع ناقصة', document.getElementById('regionTrigger'));
        if (deps.isValidRegion && !deps.isValidRegion(wilaya, region)) {
          return reject('المنطقة المختارة لا تنتمي إلى الولاية المختارة. أعد اختيار المنطقة.', 'منطقة غير صالحة', document.getElementById('regionTrigger'));
        }
      }
      if (deliveryPrice === null || deliveryPrice === undefined) {
        return reject('تعذّر تحديد سعر التوصيل لهذا الاختيار. أعد اختيار الولاية وطريقة التوصيل.', 'سعر التوصيل غير معروف');
      }

      let studio;
      try {
        // الاستوديو كسول التحميل: انتظره هنا حتماً قبل قراءة واجهته،
        // فإرسال بلا تمرير لقسمه لا يفشل ولا يتجاوز تصميماً مكتوباً
        if (deps.ensureStudio) await deps.ensureStudio();
        studio = getStudio();
      } catch {
        return reject('تعذّر تجهيز التصميم، أعد تحميل الصفحة وحاول مجدداً.', 'خطأ');
      }
      const designStatus = studio.designStatus();
      if (designStatus.needsSave && !designStatus.isSaved) {
        showToast('لا تنس حفظ تصميمك قبل المتابعة', 'على مهلك', 'warn');
        return false;
      }

      // فشل تصدير التصميم يظهر قبل الإرسال — لا طلب بلا معاينة وبرسوم
      let textDesignImage = null;
      try {
        textDesignImage = await studio.getTextDesignImage();
      } catch {
        return reject('تعذّر تجهيز صورة تصميمك، فلم يُرسل الطلب. أعد حفظ التصميم وحاول مجدداً.', 'فشل تجهيز التصميم');
      }
      if (state.designSurcharge > 0 && !textDesignImage) {
        return reject('تصميمك له رسم لكن صورة المعاينة غير جاهزة، فلم يُرسل الطلب. أعد حفظ التصميم وحاول مجدداً.', 'التصميم غير جاهز');
      }
      if (dataUrlBytes(designImage) > MAX_DESIGN_IMAGE_BYTES
        || dataUrlBytes(textDesignImage) > MAX_TEXT_IMAGE_BYTES) {
        return reject('حجم صورة التصميم كبير جداً للإرسال. أعد رفع صورة أصغر حجماً مع بقاء جودتها عالية.', 'الصورة كبيرة');
      }

      // items بطول qty-1 حتماً (حد موحّد مع الخلفية)
      let items = deps.getItemSpecs();
      if (items.length !== qty - 1) {
        buildPicker(qty);
        items = deps.getItemSpecs();
      }
      if (items.length !== qty - 1) {
        return reject('تعذّر تجهيز تفاصيل القطع الإضافية. أعد اختيار الكمية وحاول مجدداً.', 'خطأ');
      }

      const quote = deps.getPriceQuote ? deps.getPriceQuote(qty) : null;
      const city = state.deliveryMode === 'home' ? `${wilaya} - ${region}` : wilaya;
      const orderId = ensureOrderId();
      const payload = {
        orderId,
        name,
        phone,
        color,
        size,
        qty,
        city,
        wilaya,
        region: state.deliveryMode === 'home' ? region : '',
        notes,
        deliveryMode: state.deliveryMode,
        deliveryPrice,
        designSurcharge: state.designSurcharge,
        designedPieces: quote ? quote.designedPieces : 1,
        expectedSubtotal: quote ? quote.subtotal : null,
        expectedGrandTotal: quote ? quote.grandTotal : null,
        items,
        designImage,
        textDesignImage,
      };

      /* تعديل بعد مهلة غير مؤكدة لا يُبتلع: إن كان لهذا المعرّف طلب معلّق
         ومحتوى مختلف، نحسم مصير الأول قبل أي إرسال جديد */
      const pending = readPending();
      if (pending && pending.orderId === orderId) {
        let previousFingerprint = '';
        try { previousFingerprint = sessionStorage.getItem(FINGERPRINT_KEY) || ''; } catch {}
        // بصمة مفقودة (أُغلق التبويب وعاد) تُعامل كتعديل محتمل احتياطاً
        if (!previousFingerprint || previousFingerprint !== payloadFingerprint(payload)) {
          const { httpStatus, data } = await fetchOrderStatus(orderId);
          if (data?.status === 'success') {
            clearPending();
            rotateOrderId();
            showSuccessUI({ quote, amounts: serverAmounts(data), duplicate: true });
            showToast('طلبك السابق وصل فعلاً، فلم يُرسل تعديلك كطلب جديد. إن أردت طلباً إضافياً بالتعديل، اضغط «طلب جديد».', 'الطلب السابق وصل', 'warn');
            return true;
          }
          if (data?.status === 'failed') {
            clearPending();
            payload.orderId = rotateOrderId(); // التعديل يذهب بمعرّف جديد فعلاً
          } else {
            showToast('طلبك السابق ما زال قيد التأكيد، فلم يُرسل التعديل حتى لا يضيع أو يتكرر. انتظر لحظات ثم حاول مجدداً.', 'جارٍ التأكيد', 'warn');
            return false;
          }
          void httpStatus;
        }
      }

      if (btn) {
        btn.disabled = true;
        if (btnLabel) btnLabel.textContent = 'جارٍ الإرسال...';
        btn.classList.add('sending');
        try {
          (await loadSubmitFx()).startSubmitWater(btn);
        } catch {
          // المؤثرات تجميلية: فشل تحميلها لا يمنع الطلب ولا يعلّق الزر
        }
      }
      softNoticeTimer = setTimeout(() => {
        showToast('ما زال الطلب قيد الإرسال، انتظر قليلاً.', 'جارٍ الإرسال', 'warn');
      }, SOFT_WAIT_MS);

      // المعلّق يُحفظ قبل الإرسال: إغلاق التبويب في المنتصف لا يضيّع التأكيد
      savePending(payload.orderId);
      try { sessionStorage.setItem(FINGERPRINT_KEY, payloadFingerprint(payload)); } catch {}

      let res;
      let data = null;
      try {
        res = await fetchWithTimeout(ORDER_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }, HARD_TIMEOUT_MS);
        data = await res.json().catch(() => null); // الجسم يُقرأ مهما كان الرمز
      } catch {
        // شبكة/مهلة: قد يكون الطلب وصل فعلاً — الاستطلاع يحسم
        return await resolveAfterUncertainOutcome(payload.orderId, quote);
      }

      if (data?.status === 'success' || (res.ok && data?.success)) {
        return settleFinal({ state: 'success', data, httpStatus: res.status }, quote);
      }
      if (data?.status === 'failed') {
        return settleFinal({ state: 'failed', data, httpStatus: res.status }, quote);
      }
      if (data?.status === 'processing' || data?.error === 'ORDER_PROCESSING') {
        return await resolveAfterUncertainOutcome(payload.orderId, quote);
      }

      // رفض نهائي قبل إنشاء الطلب: رسالة عربية لكل رمز/حقل، والمعرّف يبقى
      // صالحاً للمحاولة المصححة لأنه لم يُنشأ به سجل
      if ([400, 403, 404, 413, 429].includes(res.status)) {
        clearPending();
        const fields = (data?.fields || []).map(f => FIELD_NAMES[f] || 'حقل في الطلب');
        const fieldsTxt = fields.length ? ` تحقق من: ${[...new Set(fields)].join('، ')}.` : '';
        showToast(`${errorMessage(data, res.status)}${fieldsTxt}`, 'لم يُرسل الطلب', 'error');
        return false;
      }

      // 5xx بلا حالة صريحة: نتيجة غير مؤكدة، الاستطلاع يحسم
      return await resolveAfterUncertainOutcome(payload.orderId, quote);
    } finally {
      if (softNoticeTimer) clearTimeout(softNoticeTimer);
      if (btn) {
        waterApi?.stopSubmitWater(btn);
        btn.disabled = false;
        btn.classList.remove('sending');
        if (btnLabel && oldText) btnLabel.textContent = oldText;
      }
      submitLock = false;
    }
  }

  /* ── RESET ── */
  function resetForm() {
    if (ui.fName) ui.fName.value = '';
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

    if (ui.fQty) ui.fQty.value = '1';
    if (ui.qtyNum) ui.qtyNum.textContent = '1';

    if (ui.fColor) ui.fColor.value = 'أبيض';
    if (ui.sumColor) ui.sumColor.textContent = 'أبيض';
    if (ui.sumDot) ui.sumDot.className = 'sum-dot white';
    if (ui.sumSize) ui.sumSize.textContent = 'M';
    if (ui.sizeCurrent) ui.sizeCurrent.textContent = 'M';

    buildPicker(1);

    // التصميم والرسم والرفع لا يرثها الطلب الجديد
    emitCatalogEvent(CatalogEvents.ORDER_RESET);
    try { getStudio().resetDesign(); } catch {}
    const detail = document.getElementById('successDetail');
    if (detail) detail.textContent = '';

    updatePriceDisplay(1);

    state.slide = 0;
    state.size = 0;
    showSlide(0, false);
    goToSize(0, false);

    if (ui.submitBtn) waterApi?.stopSubmitWater(ui.submitBtn);
    if (ui.formWrap) ui.formWrap.style.display = '';
    if (ui.successMsg) ui.successMsg.classList.remove('show');
    ui.fName?.focus?.();
  }

  ensureOrderId();
  // استئناف غير حابس للتحميل؛ زر الإرسال يرفض أثناءه برسالة صريحة
  resumePendingOrder();

  return { submitOrder, resetForm };
}
