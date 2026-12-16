/* رفع التصميم وتحليل جودة الصورة.
   قبول/حذف الرفع يُعلَن بحدث صريح (DESIGN_UPLOAD_CHANGED) لا بمراقبة سمة:
   كتابة خاصية value لا تغيّر السمة، فكانت طبقة الاستوديو لا تُفعَّل أبداً. */
import { showToast } from './toast.js?v=473e0489';
import { CatalogEvents, emitCatalogEvent, onCatalogEvent } from './events.js?v=e868ce64';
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
  // سقفا حجم: الأصلي قبل فك الترميز (ذاكرة)، والمخرج المضغوط قبل الإرسال.
  // 1.5MB عند 1600px بجودة WebP عالية تحفظ حدة الطباعة وتخفف عبء الخادم.
  const MAX_INPUT_BYTES  = 15 * 1024 * 1024;
  const MAX_OUTPUT_BYTES = 1.5 * 1024 * 1024;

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
  previewImg.removeAttribute('src');
  hiddenData.value = '';
  resetMetrics();
  emitCatalogEvent(CatalogEvents.DESIGN_UPLOAD_CHANGED, { hasImage: false });
}

  // «طلب جديد» يمسح الرفع حتى لا يرثه الطلب التالي
  onCatalogEvent(CatalogEvents.ORDER_RESET, () => {
    if (hiddenData.value || dz.classList.contains('accepted')) resetDropzone();
  });
  function shakeReject(message) {
    dz.classList.remove('analyzing');
    dz.classList.add('shake');
    setTimeout(() => dz.classList.remove('shake'), 460);
    showToast(message, 'جودة الصورة غير كافية', 'error');
  }

  async function handleFile(file) {
    if (!file.type || !file.type.startsWith('image/')) {
      shakeReject('الملف المختار ليس صورة صالحة.');
      return;
    }
    if (file.size > MAX_INPUT_BYTES) {
      shakeReject(`حجم الصورة كبير جداً (${(file.size / 1048576).toFixed(1)}MB). الحد الأقصى 15MB — صغّر الصورة أو اضغطها ثم أعد الرفع.`);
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
        if (!outDataUrl) {
          shakeReject('الصورة كبيرة جداً حتى بعد الضغط. جرّب صورة أصغر حجماً مع بقاء جودتها عالية.');
          return;
        }
previewImg.src = outDataUrl;
hiddenData.value = outDataUrl;
emitCatalogEvent(CatalogEvents.DESIGN_UPLOAD_CHANGED, { hasImage: true });

dz.classList.remove('analyzing');
dz.classList.add('accepted');

        showToast('تم قبول صورة التصميم بنجاح.', 'جودة HD مؤكدة', 'ok');
      } catch {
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

  function dataUrlBytes(dataUrl) {
    const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    return Math.floor(b64.length * 3 / 4);
  }

  /* ضغط يحفظ الشفافية والجودة: WebP عالي الجودة أولاً (أصغر بكثير من PNG
     عند نفس الحدة)، ثم تخفيض جودة/أبعاد تدريجياً حتى سقف الحجم — ولا
     ننزل تحت حد الدقة الأدنى المقبول للطباعة. null = تعذّر ضمن السقف. */
  function buildOutputDataUrl(img, maxDim) {
    let dim = maxDim;
    while (dim >= MIN_SHORT_SIDE) {
      const ratio = Math.min(1, dim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * ratio));
      const h = Math.max(1, Math.round(img.naturalHeight * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      for (const quality of [0.92, 0.85, 0.78]) {
        const webp = canvas.toDataURL('image/webp', quality);
        // متصفح لا يدعم ترميز WebP يرجع PNG صامتاً — نتحقق من النوع فعلياً
        if (webp.startsWith('data:image/webp') && dataUrlBytes(webp) <= MAX_OUTPUT_BYTES) return webp;
      }
      const png = canvas.toDataURL('image/png');
      if (dataUrlBytes(png) <= MAX_OUTPUT_BYTES) return png;
      dim = Math.round(dim * 0.8);
    }
    return null;
  }

  resetMetrics();
})();
