/* استوديو تصميم النص/الصورة على التيشرت — تنسيق فقط:
   التسعير في studio-pricing، التصدير في studio-export، العدسة في
   studio-zoom، السحب في studio-drag، الخطوط في studio-font.
   التواصل مع الكتالوج عبر عقد events.js حصراً، بلا window globals. */
import { fontState, initFontPicker } from './modules/studio-font.js?v=f2a91487';
import { showToast } from './modules/toast.js?v=473e0489';
import { CatalogEvents, emitCatalogEvent, onCatalogEvent, registerStudio } from './modules/events.js?v=e868ce64';
import { computeDesignSurcharge } from './modules/studio-pricing.js?v=216e9eb5';
import { createStudioExport } from './modules/studio-export.js?v=52d1571a';
import { createZoomLens } from './modules/studio-zoom.js?v=1ff03d60';
import { makeDraggable } from './modules/studio-drag.js?v=4d67167f';

function initStudio() {

  const stage      = document.getElementById('tdzStage');
  const shirtImg   = document.getElementById('tdzShirtImg');
  const textLayer  = document.getElementById('tdzTextLayer');
  const textEl     = document.getElementById('tdzTextEl');
  const textInput  = document.getElementById('tdzTextInput');
  const sizeNum    = document.getElementById('tdzSizeNum');
  const sizeUp     = document.getElementById('tdzSizeUp');
  const sizeDown   = document.getElementById('tdzSizeDown');
  const saveBtn    = document.getElementById('tdzSaveBtn');
  const saveLabel  = document.getElementById('tdzSaveLabel');
  const statusBox  = document.getElementById('tdzStatus');
  const editAgainBtn = document.getElementById('tdzEditAgain');
  const colorWhiteBtn = document.getElementById('tdzColorWhite');
  const colorBlackBtn = document.getElementById('tdzColorBlack');
  const hiddenOut   = document.getElementById('fTextDesignImage');
  const designToggleWrap   = document.getElementById('tdzDesignToggleWrap');
  const designToggleCard   = document.getElementById('tdzDesignToggleCard');
  const designToggleSwitch = document.getElementById('tdzDesignToggleSwitch');
  const designTogglePrevImg= document.getElementById('tdzDesignTogglePreviewImg');
  const imageLayer         = document.getElementById('tdzImageLayer');
  const imageLayerImg      = document.getElementById('tdzImageLayerImg');
  const imgSizeField       = document.getElementById('tdzImgSizeField');
  const imgSizeNum         = document.getElementById('tdzImgSizeNum');
  const imgSizeUp          = document.getElementById('tdzImgSizeUp');
  const imgSizeDown        = document.getElementById('tdzImgSizeDown');
  if (!stage || !textLayer) return; // القسم غير موجود في الصفحة
  // srcset كامل لكل لون: تبديل src وحده كان يجعل الهاتف يحمّل النسخة
  // الكاملة 1024 ويتجاهل 640 (black-studio-640 بلا مراجع سابقاً)
  const SHIRT_IMAGES = {
    white: { src: 'assets/img/white-studio.webp', srcset: 'assets/img/white-studio-640.webp 640w, assets/img/white-studio.webp 1024w' },
    black: { src: 'assets/img/black-studio.webp', srcset: 'assets/img/black-studio-640.webp 640w, assets/img/black-studio.webp 1024w' },
  };
  const MIN_SIZE = 2;
  const MAX_SIZE = 40;
  const STEP     = 2;

  // إحداثيات النص كنسبة من المنطقة (0..1) — تبقى صحيحة عند تغيير حجم الشاشة
  let posXPct = 0.5;
  let posYPct = 0.46;
  let imgPosXPct = 0.5;
  let imgPosYPct = 0.46;
  let imgScalePct = 100;
  const IMG_MIN_SCALE = 10;
  const IMG_MAX_SCALE = 100;
  const IMG_SCALE_STEP = 5;
  let designOnShirtEnabled = false;
  let fontSize = 40; // ضمن MAX_SIZE منذ البداية لا فوقه
  let currentColor = 'white';
  let savedOnce = false;




  /* لقطة حالة الاستوديو للوحدات الفرعية (عدسة/تصدير) */
  function getState() {
    return {
      text: textInput?.value || '',
      fontSize, currentColor, designOnShirtEnabled, imgScalePct,
      posXPct, posYPct, imgPosXPct, imgPosYPct,
      imageSrc: imageLayerImg?.src || '',
    };
  }

  const zoom = createZoomLens({ stage, textLayer, imageLayer, imageLayerImg, getState });
  const exporter = createStudioExport({ getState, shirtImages: { white: SHIRT_IMAGES.white.src, black: SHIRT_IMAGES.black.src } });

  function recalcDesignSurcharge() {
    const { total, parts } = computeDesignSurcharge({
      text: textInput?.value || '',
      fontSize,
      widthMultiplier: fontState.widthMultiplier,
      designOnShirtEnabled,
      hasImage: !!imageLayerImg?.src,
      imgScalePct,
    });
    // رسوم التخصيص إلى بطاقة السعر عبر عقد الأحداث لا window
    emitCatalogEvent(CatalogEvents.DESIGN_SURCHARGE, { amount: total, breakdown: parts });
    checkDesignBoundary();
    zoom.renderZoomLens();
  }

  /* ── مزامنة لون التيشرت مع السلايدر الرئيسي إن وُجد ── */
  function applyColor(color) {
    currentColor = color === 'black' ? 'black' : 'white';
    shirtImg.srcset = SHIRT_IMAGES[currentColor].srcset;
    shirtImg.src = SHIRT_IMAGES[currentColor].src;
    stage.classList.toggle('tdz-dark', currentColor === 'black');

    [colorWhiteBtn, colorBlackBtn].forEach(b => b && b.classList.remove('active'));
    if (currentColor === 'white' && colorWhiteBtn) colorWhiteBtn.classList.add('active');
    if (currentColor === 'black' && colorBlackBtn) colorBlackBtn.classList.add('active');
  }

  colorWhiteBtn?.addEventListener('click', () => applyColor('white'));
  colorBlackBtn?.addEventListener('click', () => applyColor('black'));
  /* ── ربط مع صورة التصميم المقبولة في قسم "ارفق تصميمك" ── */
  function trimTransparent(dataUrl) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0,0,img.width,img.height).data;
      let x1=img.width, y1=img.height, x2=0, y2=0;
      for (let r=0;r<img.height;r++)
        for (let s=0;s<img.width;s++)
          if (d[(r*img.width+s)*4+3]>8) {
            if(s<x1)x1=s; if(s>x2)x2=s;
            if(r<y1)y1=r; if(r>y2)y2=r;
          }
      if(x2<x1){resolve(dataUrl);return;}
      const o=document.createElement('canvas');
      o.width=x2-x1+1; o.height=y2-y1+1;
      o.getContext('2d').drawImage(img,x1,y1,o.width,o.height,0,0,o.width,o.height);
      resolve(o.toDataURL('image/png'));
    };
    img.onerror=()=>resolve(dataUrl);
    img.src=dataUrl;
  });
  }
  let uploadToken = 0; // يحرس سباق القص: حذف/رفع جديد يبطل نتيجة قديمة
  function checkUploadedDesignAvailability() {
    const approvedImg = document.getElementById('fDesignImage')?.value || '';
    const token = ++uploadToken;
    if (approvedImg) {
      if (designToggleWrap) designToggleWrap.style.display = 'block';
      if (designTogglePrevImg) designTogglePrevImg.src = approvedImg;
      if (imageLayerImg) {
        trimTransparent(approvedImg).then(src => {
          if (token !== uploadToken) return; // حُذف أو استُبدل أثناء القص
          imageLayerImg.src = src;
          recalcDesignSurcharge();
        });
      }
    } else {
      if (designToggleWrap) designToggleWrap.style.display = 'none';
      if (designTogglePrevImg) designTogglePrevImg.removeAttribute('src');
      if (imageLayerImg) imageLayerImg.removeAttribute('src');
      setDesignOnShirt(false);
    }
  }

  function setDesignOnShirt(enabled) {
    designOnShirtEnabled = enabled;
    if (designToggleSwitch) {
      designToggleSwitch.classList.toggle('on', enabled);
      designToggleSwitch.setAttribute('aria-checked', enabled ? 'true' : 'false');
    }
    if (designToggleCard) designToggleCard.classList.toggle('active', enabled);
    if (imageLayer) imageLayer.style.display = enabled ? 'flex' : 'none';
    if (imgSizeField) imgSizeField.style.display = enabled ? 'flex' : 'none';
    if (enabled) markUnsaved();
    recalcDesignSurcharge();
  }

  designToggleSwitch?.addEventListener('click', () => setDesignOnShirt(!designOnShirtEnabled));
  designToggleSwitch?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDesignOnShirt(!designOnShirtEnabled); }
  });

  // حدث صريح من وحدة الرفع عند القبول/الحذف — مراقبة سمة value لا ترى
  // كتابة الخاصية، فكانت طبقة الصورة لا تُفعَّل أبداً
  onCatalogEvent(CatalogEvents.DESIGN_UPLOAD_CHANGED, checkUploadedDesignAvailability);
  let _boundaryWarnTimer = null;


  function checkDesignBoundary() {
    const printArea = document.getElementById('tdzPrintArea');
    if (!printArea) return;
    const pa  = printArea.getBoundingClientRect();
    const tolerance = pa.width * 0.06;
    let out = false;

    if ((textInput?.value || '').trim() && textLayer) {
      const r = textLayer.getBoundingClientRect();
      if (r.left < pa.left - tolerance || r.right  > pa.right  + tolerance ||
          r.top  < pa.top  - tolerance || r.bottom > pa.bottom + tolerance) out = true;
    }

    if (designOnShirtEnabled && imageLayer?.style.display !== 'none') {
      const r = imageLayer.getBoundingClientRect();
      if (r.left < pa.left - tolerance || r.right  > pa.right  + tolerance ||
          r.top  < pa.top  - tolerance || r.bottom > pa.bottom + tolerance) out = true;
    }

    clearTimeout(_boundaryWarnTimer);
    if (out) {
      _boundaryWarnTimer = setTimeout(() => {
        showToast('قم بتعديل التصميم أو الخط داخل التيشرت', 'إضبط أبعاد', 'warn');
      }, 700);
    }
  }
  /* ── النص ── */
  function refreshTextContent() {
    const val = textInput.value.trim();
    textEl.textContent = val || 'اكتب نصك هنا';
    stage.classList.toggle('tdz-has-text', val.length > 0);
    markUnsaved();
    recalcDesignSurcharge();
  }
  let _tdzInputTimer = null;
  textInput?.addEventListener('input', () => {
    clearTimeout(_tdzInputTimer);
    _tdzInputTimer = setTimeout(refreshTextContent, 120);
  });

  /* ── الحجم ── */
  function applySize(px) {
    fontSize = Math.min(MAX_SIZE, Math.max(MIN_SIZE, px));
    textEl.style.fontSize = fontSize + 'px';
    sizeNum.textContent = fontSize;
    markUnsaved();
    recalcDesignSurcharge();
  }

  sizeUp?.addEventListener('click', () => applySize(fontSize + STEP));
  sizeDown?.addEventListener('click', () => applySize(fontSize - STEP));

  function applyImgScale(pct) {
    imgScalePct = Math.min(IMG_MAX_SCALE, Math.max(IMG_MIN_SCALE, pct));
    if (imageLayer) {
      imageLayer.style.width  = (imgScalePct * 0.32) + '%';
  imageLayer.style.height = (imgScalePct * 0.32) + '%';
    }
    if (imgSizeNum) imgSizeNum.textContent = imgScalePct;
    markUnsaved();
    recalcDesignSurcharge();
  }

  imgSizeUp?.addEventListener('click',   () => applyImgScale(imgScalePct + IMG_SCALE_STEP));
  imgSizeDown?.addEventListener('click', () => applyImgScale(imgScalePct - IMG_SCALE_STEP));


  /* ── الموضع ── */
  function applyPosition() {
    textLayer.style.left = (posXPct * 100) + '%';
    textLayer.style.top  = (posYPct * 100) + '%';
  }

  function applyImagePosition() {
    if (!imageLayer) return;
    imageLayer.style.left = (imgPosXPct * 100) + '%';
    imageLayer.style.top  = (imgPosYPct * 100) + '%';
  }

  /* ── سحب طبقتَي النص والصورة ── */
  makeDraggable({
    el: textLayer, stage,
    getPos: () => ({ x: posXPct, y: posYPct }),
    setPos: (x, y) => { posXPct = x; posYPct = y; applyPosition(); },
    onMove: () => { markUnsaved(); if (zoom.shouldShowLens()) zoom.renderZoomLens(); },
    onEnd: () => { checkDesignBoundary(); zoom.renderZoomLens(); },
  });
  makeDraggable({
    el: imageLayer, stage,
    getPos: () => ({ x: imgPosXPct, y: imgPosYPct }),
    setPos: (x, y) => { imgPosXPct = x; imgPosYPct = y; applyImagePosition(); },
    onMove: () => { markUnsaved(); if (zoom.shouldShowLens()) zoom.renderZoomLens(); },
    onEnd: () => { checkDesignBoundary(); zoom.renderZoomLens(); },
  });

  /* ── حالة الحفظ ── */
  function markUnsaved() {
    if (!savedOnce) return;
    savedOnce = false;
    statusBox.style.display = 'none';
    saveBtn.style.display = '';
    saveBtn.classList.remove('tdz-saved');
    saveLabel.textContent = 'حفظ التصميم ✓';
    if (hiddenOut) {
  hiddenOut.value = '';
  hiddenOut.dataset.exportKey = '';
  }
  }

  editAgainBtn?.addEventListener('click', () => {
    statusBox.style.display = 'none';
    saveBtn.style.display = '';
  });

  /* ── زر الحفظ ── */
  saveBtn?.addEventListener('click', async () => {
  const hasText = (textInput?.value || '').trim().length > 0;
  const hasImage = !!(designOnShirtEnabled && imageLayerImg?.src);

  if (!hasText && !hasImage) {
    showToast('أضف نصًا أو فعّل التصميم المرفوع أولاً.', 'لا يوجد محتوى', 'error');
    return;
  }

  saveBtn.disabled = true;
  saveLabel.textContent = 'جارٍ الحفظ...';

  try {
    const dataUrl = await exporter.getFinalTextDesignImage(true);
    if (!dataUrl) throw new Error('EXPORT_FAILED');

    savedOnce = true;
    if (hiddenOut) hiddenOut.value = dataUrl;

    saveBtn.style.display = 'none';
    statusBox.style.display = 'flex';

    showToast('تم حفظ التصميم كما يظهر الآن.', 'تم الحفظ', 'ok');
  } catch (err) {
    console.error(err);
    showToast('تعذّر حفظ التصميم. تأكد من وجود محتوى صالح.', 'خطأ في الحفظ', 'error');
  } finally {
    saveBtn.disabled = false;
    saveLabel.textContent = 'حفظ التصميم ✓';
  }
  });


  /* ── واجهة الاستوديو المسجلة في عقد events.js ──
     يطلبها نظام الطلب عند الإرسال؛ غيابها خطأ صريح لا صامت. */
  registerStudio({
    designStatus() {
      const hasText = (textInput?.value || '').trim().length > 0;
      return { needsSave: hasText || designOnShirtEnabled, isSaved: savedOnce };
    },
    getTextDesignImage: force => exporter.getFinalTextDesignImage(force),
    exportDesignPNG: () => exporter.exportDesignPNG(),
    resetDesign() {
      // «طلب جديد»: لا نص/رسم/طبقة صورة/حفظ سابق يرثه الطلب التالي
      if (textInput) textInput.value = '';
      uploadToken++;
      setDesignOnShirt(false);
      if (imageLayerImg) imageLayerImg.removeAttribute('src');
      savedOnce = false;
      if (hiddenOut) { hiddenOut.value = ''; hiddenOut.dataset.exportKey = ''; }
      if (statusBox) statusBox.style.display = 'none';
      if (saveBtn) { saveBtn.style.display = ''; saveBtn.classList.remove('tdz-saved'); }
      if (saveLabel) saveLabel.textContent = 'حفظ التصميم ✓';
      fontPicker?.resetFont();
      applySize(40);
      refreshTextContent();
      recalcDesignSurcharge();
    },
  });

  // مزامنة لون التيشرت مع السلايدر الرئيسي عبر عقد الأحداث،
  // وآخر لون يُعاد عند الاشتراك فلا يهم ترتيب التحميل
  onCatalogEvent(CatalogEvents.COLOR_CHANGED, ({ index }) => {
    applyColor(index === 1 ? 'black' : 'white');
  });

  const fontPicker = initFontPicker({ textEl, markUnsaved, recalcDesignSurcharge });

  /* ── تهيئة أولية ── */
  checkUploadedDesignAvailability();
  imageLayerImg?.addEventListener('load', recalcDesignSurcharge);
  applyColor(currentColor); // آخر لون معروف (إعادة الحدث عند التحميل الكسول)
  applySize(40);
  applyPosition();
  refreshTextContent();
  applyImagePosition();
  applyImgScale(100);

}

initStudio();
