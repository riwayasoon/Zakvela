/* استوديو تصميم النص/الصورة — يُحمَّل بعد catalog.js */
/* ══════════════════════════════════════
   TEXT DESIGN STUDIO — LOGIC
   يُحمَّل بعد سكريبت الصفحة الرئيسي (في وسم <script> خاص أو ملف منفصل)
══════════════════════════════════════ */
(() => {
  'use strict';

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
  const fUploadedOnShirt   = document.getElementById('fUploadedDesignOnShirt');
  if (!stage || !textLayer) return; // القسم غير موجود في الصفحة
  const SHIRT_IMAGES = { white: 'imag/white1.png', black: 'imag/black1.png' };
  Object.values(SHIRT_IMAGES).forEach(src => { new Image().src = src; });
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
  let fontSize = 42;
  let currentColor = 'white';
  let savedOnce = false;



  /* ══════════════════════════════════════
     نظام تسعير التخصيص بحسب الحجم الحقيقي
  ══════════════════════════════════════ */
  // المساحة الحقيقية (بالسنتيمتر) التي تمثلها منطقة الطباعة tdzPrintArea
  // ⚠️ عدّل هاتين القيمتين حسب القياس الفعلي على التيشرت الحقيقي (نفس منطق معايرة المنطقة التي قمت بها سابقاً)
  const PRINT_AREA_REAL_WIDTH_CM  = 30;
  const PRINT_AREA_REAL_HEIGHT_CM = 40;

  // نظام تسعير احتياطي (يُستخدم فقط إن تعذّر قياس المساحة الحقيقية)
  const FONT_SIZE_PRICE_TIERS = [
    { minPx: 10, maxPx: 18, price: 1800, label: 'نص صغير' },
    { minPx: 20, maxPx: 40, price: 2000, label: 'نص كبير' },
  ];
  const THIN_CHARS = new Set('اأإآىوردذزهة ');
  let fontWidthMultiplier = 1.0;

 // التسعير الدقيق: يُحسب من المساحة الحقيقية (سم²) للنص فعلياً — معايرة وفق سوق طباعة DTF بالجزائر
  const TEXT_MIN_PRICE     = 150;
  const TEXT_FREE_AREA_CM2 = 8;
  const TEXT_PRICE_PER_CM2 = 10;
  const TEXT_MAX_PRICE     = 2500;
  function getTextPriceByArea(widthCm, heightCm) {
    const areaCm2 = Math.max(0, widthCm * heightCm);
    const extra   = Math.max(0, areaCm2 - TEXT_FREE_AREA_CM2);
    let price = TEXT_MIN_PRICE + extra * TEXT_PRICE_PER_CM2;
    price = Math.min(TEXT_MAX_PRICE, Math.round(price / 50) * 50);
    let label = 'نص صغير';
    if (areaCm2 > 60) label = 'نص ضخم';
    else if (areaCm2 > 30) label = 'نص كبير';
    else if (areaCm2 > 12) label = 'نص متوسط';
    return { price, label, areaCm2: Math.round(areaCm2 * 10) / 10 };
  }

  function getCmScale() {
    const printArea = document.getElementById('tdzPrintArea');
    if (!printArea) return null;
    const rect = printArea.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      pxPerCmX: rect.width  / PRINT_AREA_REAL_WIDTH_CM,
      pxPerCmY: rect.height / PRINT_AREA_REAL_HEIGHT_CM,
    };
  }

  function getTextSizeCm() {
    const scale = getCmScale();
    if (!scale || !textEl) return null;
    const rect = textEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      widthCm:  rect.width  / scale.pxPerCmX,
      heightCm: rect.height / scale.pxPerCmY,
    };
  }

  function getImageSizeCm() {
    const scale = getCmScale();
    if (!scale || !imageLayerImg || !imageLayerImg.naturalWidth || !imageLayer) return null;
    const boxRect = imageLayer.getBoundingClientRect();
    if (!boxRect.width || !boxRect.height) return null;

    // الصورة تُعرض بـ object-fit:contain داخل الصندوق، فنحسب الحجم المعروض فعلياً لا حجم الصندوق
    const imgRatio = imageLayerImg.naturalWidth / imageLayerImg.naturalHeight;
    const boxRatio = boxRect.width / boxRect.height;
    let renderW, renderH;
    if (boxRatio > imgRatio) {
      renderH = boxRect.height;
      renderW = renderH * imgRatio;
    } else {
      renderW = boxRect.width;
      renderH = renderW / imgRatio;
    }
    return {
      widthCm:  renderW / scale.pxPerCmX,
      heightCm: renderH / scale.pxPerCmY,
    };
  }

  function countSignificantChars(text) {
    return [...(text || '')].filter(ch => !THIN_CHARS.has(ch)).length;
  }

  function getTextPriceInfo(px) {
    const eff = Math.round(px * fontWidthMultiplier);
    for (const tier of FONT_SIZE_PRICE_TIERS) {
      if (eff >= tier.minPx && eff <= tier.maxPx) return tier;
    }
    return FONT_SIZE_PRICE_TIERS[FONT_SIZE_PRICE_TIERS.length - 1];
  }

  // تسعير الصورة: سعر ثابت حسب نسبة التكبير المختارة (10%–45% = صغير، 50%–100% = كبير) — مطابق تماماً لتسعير المورد
  const IMAGE_SMALL_PRICE        = 1800;
  const IMAGE_LARGE_PRICE        = 2000;
  const IMAGE_SIZE_THRESHOLD_PCT = 50;

  function getImagePriceByScale(scalePct) {
    const isLarge = scalePct >= IMAGE_SIZE_THRESHOLD_PCT;
    return {
      price: isLarge ? IMAGE_LARGE_PRICE : IMAGE_SMALL_PRICE,
      label: isLarge ? 'تصميم كبير' : 'تصميم صغير',
      areaCm2: null
    };
  }
  let _designLineParts = { text: null, image: null };

  function recalcDesignSurcharge() {
    let total = 0;
    _designLineParts = { text: null, image: null };

    const textVal = (textInput?.value || '').trim();
    if (textVal.length > 0) {
      const tierInfo = getTextPriceInfo(fontSize);
      const textInfo = { price: tierInfo.price, label: tierInfo.label, areaCm2: null };
      total += textInfo.price;
      _designLineParts.text = textInfo;
    }

    if (designOnShirtEnabled && imageLayerImg?.src) {
      const info = getImagePriceByScale(imgScalePct);
      total += info.price;
      _designLineParts.image = info;
    }

    window.setDesignSurcharge?.(total, _designLineParts);
    checkDesignBoundary();
    renderZoomLens();
  }
  /* ── مزامنة لون التيشرت مع السلايدر الرئيسي إن وُجد ── */
  function applyColor(color) {
    currentColor = color === 'black' ? 'black' : 'white';
    shirtImg.src = SHIRT_IMAGES[currentColor];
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
  function checkUploadedDesignAvailability() {
    const approvedImg = document.getElementById('fDesignImage')?.value || '';
    if (approvedImg) {
      if (designToggleWrap) designToggleWrap.style.display = '';
      if (designTogglePrevImg) designTogglePrevImg.src = approvedImg;
      if (imageLayerImg) {
  trimTransparent(approvedImg).then(src => {
    imageLayerImg.src = src;
  });
}          } else {
      if (designToggleWrap) designToggleWrap.style.display = 'none';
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
    if (imgSizeField) imgSizeField.style.display = enabled ? '' : 'none';
    if (enabled) markUnsaved();
    recalcDesignSurcharge();
  }

  designToggleSwitch?.addEventListener('click', () => setDesignOnShirt(!designOnShirtEnabled));
  designToggleSwitch?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDesignOnShirt(!designOnShirtEnabled); }
  });

  const fDesignImageEl = document.getElementById('fDesignImage');
if (fDesignImageEl) {
  const _observer = new MutationObserver(checkUploadedDesignAvailability);
  _observer.observe(fDesignImageEl, { attributes: true, attributeFilter: ['value'] });
}
let _boundaryWarnTimer = null;

// استدعاء مبدئي واحد فقط
checkUploadedDesignAvailability();
imageLayerImg?.addEventListener('load', recalcDesignSurcharge);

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
        window.showToast?.('قم بتعديل التصميم أو الخط داخل التيشرت', 'إضبط أبعاد', 'warn');
      }, 700);
    }
  }
  /* ── ZOOM LENS ── */
  const ZOOM_FACTOR = 3.5;
  const ZOOM_PX = 132;

  function shouldShowLens() {
    const hasSmallText = (textInput?.value||'').trim().length > 0 && fontSize < 10;
    const hasSmallImg  = designOnShirtEnabled && imgScalePct < 25;
    return hasSmallText || hasSmallImg;
  }

  function renderZoomLens() {
    const zoomLens   = document.getElementById('tdzZoomLens');
    const zoomCanvas = document.getElementById('tdzZoomCanvas');
    if (!zoomLens || !zoomCanvas || !stage) return;
    if (!shouldShowLens()) { zoomLens.style.display = 'none'; return; }
    zoomLens.style.display = 'block';

    const dpr = devicePixelRatio || 1;
    const sz  = ZOOM_PX * dpr;
    if (zoomCanvas.width !== sz) {
      zoomCanvas.width  = sz; zoomCanvas.height = sz;
      zoomCanvas.style.width = ZOOM_PX + 'px'; zoomCanvas.style.height = ZOOM_PX + 'px';
    }
    const ctx = zoomCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, ZOOM_PX, ZOOM_PX);

    const sRect  = stage.getBoundingClientRect();
    const focusX = (designOnShirtEnabled && imgScalePct < 25) ? imgPosXPct : posXPct;
    const focusY = (designOnShirtEnabled && imgScalePct < 25) ? imgPosYPct : posYPct;
    const dynamicZoom = Math.max(ZOOM_FACTOR, 30 / Math.max(1, fontSize));
    const areaW  = ZOOM_PX / dynamicZoom;
    const areaH  = ZOOM_PX / dynamicZoom;
    const areaX  = focusX * sRect.width  - areaW / 2;
    const areaY  = focusY * sRect.height - areaH / 2;

    const shirtEl = document.getElementById('tdzShirtImg');
    if (shirtEl?.complete && shirtEl.naturalWidth) {
      const sr = shirtEl.getBoundingClientRect();
      ctx.drawImage(shirtEl,
    (sr.left - sRect.left - areaX) * dynamicZoom,
        (sr.top  - sRect.top  - areaY) * dynamicZoom,
        sr.width * dynamicZoom, sr.height * dynamicZoom);
    }
    if (designOnShirtEnabled && imageLayerImg?.complete && imageLayerImg.naturalWidth && imageLayer?.style.display !== 'none') {
      const lr = imageLayer.getBoundingClientRect();
      ctx.drawImage(imageLayerImg,
    (lr.left - sRect.left - areaX) * dynamicZoom,
        (lr.top  - sRect.top  - areaY) * dynamicZoom,
        lr.width * dynamicZoom, lr.height * dynamicZoom);
    }
    const textVal = (textInput?.value||'').trim();
    if (textVal && textLayer) {
      const tr = textLayer.getBoundingClientRect();
      ctx.save();
      ctx.font = `700 ${Math.round(fontSize * dynamicZoom)}px "${customFontFamily||activeFontFamily||'Tajawal'}", Tajawal, sans-serif`;
      ctx.fillStyle = currentColor === 'black' ? '#fff' : '#111';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
      ctx.fillText(textVal,
        (tr.left - sRect.left + tr.width  / 2 - areaX) * dynamicZoom,
        (tr.top  - sRect.top  + tr.height / 2 - areaY) * dynamicZoom);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(.5, .5, ZOOM_PX - 1, ZOOM_PX - 1);
  }
  // إن كان نظام السلايدر الرئيسي (showSlide) موجوداً، نتزامن معه تلقائياً
  window.syncDesignMockup = function (slideIndex) {
    applyColor(slideIndex === 1 ? 'black' : 'white');
  };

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

  function clamp01(n) { return Math.min(1, Math.max(0, n)); }

  /* ── السحب (Pointer Events: يدعم اللمس والماوس معاً) ── */
  let dragging = false;
  let dragStartX = 0, dragStartY = 0;
  let startPosX = 0, startPosY = 0;

  function getStageRect() { return stage.getBoundingClientRect(); }

  function onPointerDown(e) {
    dragging = true;
    textLayer.classList.add('dragging');
    const rect = getStageRect();
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startPosX = posXPct;
    startPosY = posYPct;
    textLayer.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const rect = getStageRect();
    const dx = (e.clientX - dragStartX) / rect.width;
    const dy = (e.clientY - dragStartY) / rect.height;
    posXPct = clamp01(startPosX + dx);
    posYPct = clamp01(startPosY + dy);
    applyPosition();
    markUnsaved();
    if (shouldShowLens()) renderZoomLens();
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    textLayer.classList.remove('dragging');
    textLayer.releasePointerCapture?.(e.pointerId);
    checkDesignBoundary();
    renderZoomLens();
  }

  textLayer.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
/* ── سحب طبقة الصورة ── */
  function applyImagePosition() {
    if (!imageLayer) return;
    imageLayer.style.left = (imgPosXPct * 100) + '%';
    imageLayer.style.top  = (imgPosYPct * 100) + '%';
  }

  let imgDragging = false;
  let imgDragStartX = 0, imgDragStartY = 0;
  let imgStartPosX = 0, imgStartPosY = 0;

  function onImgPointerDown(e) {
    imgDragging = true;
    imageLayer.classList.add('dragging');
    imgDragStartX = e.clientX;
    imgDragStartY = e.clientY;
    imgStartPosX = imgPosXPct;
    imgStartPosY = imgPosYPct;
    imageLayer.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  }

  function onImgPointerMove(e) {
    if (!imgDragging) return;
    const rect = getStageRect();
    const dx = (e.clientX - imgDragStartX) / rect.width;
    const dy = (e.clientY - imgDragStartY) / rect.height;
    imgPosXPct = clamp01(imgStartPosX + dx);
    imgPosYPct = clamp01(imgStartPosY + dy);
    applyImagePosition();
    markUnsaved();
    if (shouldShowLens()) renderZoomLens();
  }

  function onImgPointerUp(e) {
    if (!imgDragging) return;
    imgDragging = false;
    imageLayer.classList.remove('dragging');
    دimageLayer.releasePointerCapture?.(e.pointerId);
    checkDesignBoundary();
    renderZoomLens();
  }

  imageLayer?.addEventListener('pointerdown', onImgPointerDown);
  window.addEventListener('pointermove',  onImgPointerMove);
  window.addEventListener('pointerup',    onImgPointerUp);
  window.addEventListener('pointercancel',onImgPointerUp);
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

  /* ── EXPORT / SAVE STATE ── */
const EXPORT_SIZE = 1600;
let exportLock = false;
let lastExportKey = '';

function tdzLoadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    img.src = src;
  });
}

function tdzWrapTextToLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split(/\n+/);
  const lines = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);

    if (!words.length) {
      lines.push('');
      continue;
    }

    let current = '';

    for (const word of words) {
      const test = current ? `${current} ${word}` : word;

      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }

    if (current) lines.push(current);
  }

  return lines.length ? lines : [''];
}

function tdzDrawContain(ctx, img, boxX, boxY, boxW, boxH) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const ratio = Math.min(boxW / iw, boxH / ih);
  const dw = iw * ratio;
  const dh = ih * ratio;
  const dx = boxX + (boxW - dw) / 2;
  const dy = boxY + (boxH - dh) / 2;

  ctx.drawImage(img, dx, dy, dw, dh);
}

function getExportKey() {
  return JSON.stringify({
    color: currentColor,
    text: textInput?.value?.trim() || '',
    fontSize: fontSize,
    posXPct,
    posYPct,
    designOnShirtEnabled,
    imgPosXPct,
    imgPosYPct,
    imgScalePct,
    imageSrc: imageLayerImg?.src || '',
  });
}

const _shirtImgCache = {};
async function tdzLoadImageCached(src) {
  if (_shirtImgCache[src]) return _shirtImgCache[src];
  const img = await tdzLoadImage(src);
  _shirtImgCache[src] = img;
  return img;
}

async function exportDesignPNG() {
  const stageEl = document.getElementById('tdzStage');
  const shirtEl = document.getElementById('tdzShirtImg');
  const textElLive = document.getElementById('tdzTextEl');
  const textLayerEl = document.getElementById('tdzTextLayer');
  const imageLayerEl = document.getElementById('tdzImageLayer');
  const imageEl = document.getElementById('tdzImageLayerImg');

  if (!stageEl || !shirtEl) throw new Error('MISSING_STAGE');

  const text = (textInput?.value || '').trim();
  const hasImage = !!(designOnShirtEnabled && imageEl?.src);
  if (!text && !hasImage) throw new Error('NO_EXPORT_CONTENT');

  if (document.fonts?.ready) {
    try { await document.fonts.ready; } catch (_) {}
  }
const exportFamily = customFontFamily || activeFontFamily || 'Tajawal';
await document.fonts.load(`700 ${Math.max(8, Math.round(fontSize))}px "${exportFamily}"`).catch(() => {});
  const stageRect = stageEl.getBoundingClientRect();
  if (!stageRect.width || !stageRect.height) throw new Error('INVALID_STAGE');

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_SIZE;
  canvas.height = EXPORT_SIZE;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) throw new Error('CANVAS_CTX_FAILED');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);

  // التيشرت كما يظهر للمستخدم
  const shirt = await tdzLoadImageCached(SHIRT_IMAGES[currentColor]);
  const shirtRect = shirtEl.getBoundingClientRect();
  const shirtBoxX = ((shirtRect.left - stageRect.left) / stageRect.width) * EXPORT_SIZE;
  const shirtBoxY = ((shirtRect.top - stageRect.top) / stageRect.height) * EXPORT_SIZE;
  const shirtBoxW = (shirtRect.width / stageRect.width) * EXPORT_SIZE;
  const shirtBoxH = (shirtRect.height / stageRect.height) * EXPORT_SIZE;
  tdzDrawContain(ctx, shirt, shirtBoxX, shirtBoxY, shirtBoxW, shirtBoxH);

  // الصورة المرفوعة فوق التيشرت كما تظهر الآن
  if (hasImage) {
    try {
      const overlay = await tdzLoadImage(imageEl.src);
      const layerRect = imageLayerEl.getBoundingClientRect();
      const layerBoxX = ((layerRect.left - stageRect.left) / stageRect.width) * EXPORT_SIZE;
      const layerBoxY = ((layerRect.top - stageRect.top) / stageRect.height) * EXPORT_SIZE;
      const layerBoxW = (layerRect.width / stageRect.width) * EXPORT_SIZE;
      const layerBoxH = (layerRect.height / stageRect.height) * EXPORT_SIZE;
      tdzDrawContain(ctx, overlay, layerBoxX, layerBoxY, layerBoxW, layerBoxH);
    } catch (_) {}
  }

  // النص كما يظهر للمستخدم الآن
  if (text) {
    const textRect = textLayerEl.getBoundingClientRect();
    const textCenterX = (((textRect.left - stageRect.left) + textRect.width / 2) / stageRect.width) * EXPORT_SIZE;
    const textCenterY = (((textRect.top - stageRect.top) + textRect.height / 2) / stageRect.height) * EXPORT_SIZE;

    const textStyle = getComputedStyle(textElLive);
    const liveFontSize = parseFloat(textStyle.fontSize) || fontSize;
    const liveLineHeight = parseFloat(textStyle.lineHeight) || liveFontSize * 1.15;

    const scale = EXPORT_SIZE / stageRect.width;
    const exportFontSize = Math.max(8, Math.round(liveFontSize * scale));
    const exportLineHeight = liveLineHeight * scale;

    const maxLineWidth = Math.max(40, ((textRect.width - 12) / stageRect.width) * EXPORT_SIZE);

    ctx.save();
    const exportFamily = customFontFamily || activeFontFamily || 'Tajawal';
    
ctx.font = `700 ${exportFontSize}px "${exportFamily}", Tajawal, system-ui, sans-serif`;
    ctx.fillStyle = currentColor === 'black' ? '#ffffff' : '#111111';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';

    const lines = tdzWrapTextToLines(ctx, text, maxLineWidth);
    const totalHeight = exportLineHeight * lines.length;
    let startY = textCenterY - totalHeight / 2 + exportLineHeight / 2;

    lines.forEach(line => {
      ctx.fillText(line, textCenterX, startY);
      startY += exportLineHeight;
    });

    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}

async function getFinalTextDesignImage(force = false) {
  const hiddenOut = document.getElementById('fTextDesignImage');
  const key = getExportKey();

  if (!force && hiddenOut?.value && hiddenOut.dataset.exportKey === key) {
    return hiddenOut.value;
  }

  if (exportLock && !force) {
    return hiddenOut?.value || null;
  }

  exportLock = true;
  try {
    const dataUrl = await exportDesignPNG();
    if (hiddenOut) {
      hiddenOut.value = dataUrl;
      hiddenOut.dataset.exportKey = key;
    }
    return dataUrl;
  } catch (err) {
    return null;
  } finally {
    exportLock = false;
  }
}

window.exportDesignPNG = exportDesignPNG;
window.getTextDesignImage = getFinalTextDesignImage;

window.tdzDesignStatus = function() {
  const hasText = (textInput?.value || '').trim().length > 0;
  const needsSave = hasText || designOnShirtEnabled;
  return { needsSave, isSaved: savedOnce };
};

/* ── زر الحفظ ── */
saveBtn?.addEventListener('click', async () => {
  const hasText = (textInput?.value || '').trim().length > 0;
  const hasImage = !!(designOnShirtEnabled && imageLayerImg?.src);

  if (!hasText && !hasImage) {
    window.showToast?.('أضف نصًا أو فعّل التصميم المرفوع أولاً.', 'لا يوجد محتوى', 'error');
    return;
  }

  saveBtn.disabled = true;
  saveLabel.textContent = 'جارٍ الحفظ...';

  try {
    const dataUrl = await getFinalTextDesignImage(true);
    if (!dataUrl) throw new Error('EXPORT_FAILED');

    savedOnce = true;
    if (hiddenOut) hiddenOut.value = dataUrl;

    saveBtn.style.display = 'none';
    statusBox.style.display = 'flex';

    window.showToast?.('تم حفظ التصميم كما يظهر الآن.', 'تم الحفظ', 'ok');
  } catch (err) {
    console.error(err);
    window.showToast?.('تعذّر حفظ التصميم. تأكد من وجود محتوى صالح.', 'خطأ في الحفظ', 'error');
  } finally {
    saveBtn.disabled = false;
    saveLabel.textContent = 'حفظ التصميم ✓';
  }
});

  
/* ══════════════════════════════════════
   FONT PICKER LOGIC
══════════════════════════════════════ */


let activeFontFamily = 'Tajawal';
let customFontFamily = null;
let loadedFonts = new Set();

function applyFontToStage(family) {
  activeFontFamily = family;
  if (textEl) textEl.style.fontFamily = `"${family}", Tajawal, system-ui, sans-serif`;
  markUnsaved();
}




/* ── رفع الخط المخصص ── */
const fontDropzone  = document.getElementById('tdzFontDropzone');
const fontFileInput = document.getElementById('tdzFontFileInput');
const fontAccepted  = document.getElementById('tdzFontAccepted');
const fontDzInner   = document.getElementById('tdzFontDzInner');
const fontNameEl    = document.getElementById('tdzFontName');
const fontRemoveBtn = document.getElementById('tdzFontRemoveBtn');

const ALLOWED_FONT_EXT = ['.ttf', '.otf', '.woff', '.woff2'];

function fontExtOk(filename) {
  return ALLOWED_FONT_EXT.some(ext => filename.toLowerCase().endsWith(ext));
}

function prettyFontName(filename) {
  return filename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
}

async function applyCustomFont(file) {
  if (!fontExtOk(file.name)) {
    fontDropzone.classList.add('shake');
    setTimeout(() => fontDropzone.classList.remove('shake'), 460);
    window.showToast?.('صيغة الخط غير مدعومة. استخدم TTF أو OTF أو WOFF.', 'خطأ', 'error');
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: file.type || 'font/ttf' });
    const blobUrl = URL.createObjectURL(blob);
    const familyName = `CustomFont_${Date.now()}`;

    const face = new FontFace(familyName, `url(${blobUrl})`);
    await face.load();
    document.fonts.add(face);
    await document.fonts.ready.catch(() => {});
    loadedFonts.add(familyName);
    customFontFamily = familyName;

    try {
      const _tc = document.createElement('canvas');
      const _tx = _tc.getContext('2d');
      const _ts = 'أبجد هوزحطي';
      _tx.font = `700 42px "Tajawal"`;
      const _bw = _tx.measureText(_ts).width;
      _tx.font = `700 42px "${familyName}"`;
      const _cw = _tx.measureText(_ts).width;
      fontWidthMultiplier = (_bw > 0) ? Math.max(1.0, _cw / _bw) : 1.0;
    } catch (_) { fontWidthMultiplier = 1.0; }

    // تحديث واجهة الدروب زون
    if (fontNameEl) fontNameEl.textContent = prettyFontName(file.name);
    if (fontDzInner) fontDzInner.style.display = 'none';
    if (fontAccepted) fontAccepted.style.display = 'flex';

    // إلغاء تحديد بطاقات المعرض
    

    applyFontToStage(familyName);
    window.showToast?.('تم تحميل الخط بنجاح.', 'خط مخصص', 'ok');
  } catch (err) {
    fontDropzone.classList.add('shake');
    setTimeout(() => fontDropzone.classList.remove('shake'), 460);
    window.showToast?.('تعذّر قراءة ملف الخط. جرّب ملفاً آخر.', 'خطأ', 'error');
  }
}

fontDropzone?.addEventListener('click', () => {
  if (fontAccepted?.style.display === 'flex') return;
  fontFileInput?.click();
});
fontDropzone?.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && fontAccepted?.style.display !== 'flex') {
    e.preventDefault();
    fontFileInput?.click();
  }
});
fontFileInput?.addEventListener('change', () => {
  const f = fontFileInput.files?.[0];
  if (f) applyCustomFont(f);
  fontFileInput.value = '';
});

['dragenter','dragover'].forEach(ev => {
  fontDropzone?.addEventListener(ev, e => {
    e.preventDefault();
    if (fontAccepted?.style.display === 'flex') return;
    fontDropzone.classList.add('drag-over');
  });
});
['dragleave','drop'].forEach(ev => {
  fontDropzone?.addEventListener(ev, e => {
    e.preventDefault();
    fontDropzone.classList.remove('drag-over');
  });
});
fontDropzone?.addEventListener('drop', e => {
  const f = e.dataTransfer?.files?.[0];
  if (f) applyCustomFont(f);
});

fontRemoveBtn?.addEventListener('click', e => {
  e.stopPropagation();
  customFontFamily = null;
  fontWidthMultiplier = 1.0;
  if (fontAccepted) fontAccepted.style.display = 'none';
  if (fontDzInner) fontDzInner.style.display = '';
  applyFontToStage('Tajawal');
  recalcDesignSurcharge();
});
  /* ── تهيئة أولية ── */
  applyColor('white');
  applySize(42);
  applyPosition();
  refreshTextContent();
  applyImagePosition();
  applyImgScale(100);
  
  
})();
