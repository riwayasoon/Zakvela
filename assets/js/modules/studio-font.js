/* منتقي خطوط الاستوديو ورفع الخط المخصص. */
import { showToast } from './toast.js?v=473e0489';
export const fontState = {
  active: 'Tajawal',
  custom: null,
  loaded: new Set(),
  widthMultiplier: 1.0,
};

export function initFontPicker({ textEl, markUnsaved, recalcDesignSurcharge }) {
  /* ══════════════════════════════════════
     FONT PICKER LOGIC
  ══════════════════════════════════════ */



  function applyFontToStage(family) {
    fontState.active = family;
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
      showToast('صيغة الخط غير مدعومة. استخدم TTF أو OTF أو WOFF.', 'خطأ', 'error');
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
      fontState.loaded.add(familyName);
      fontState.custom = familyName;

      try {
        const _tc = document.createElement('canvas');
        const _tx = _tc.getContext('2d');
        const _ts = 'أبجد هوزحطي';
        _tx.font = `700 42px "Tajawal"`;
        const _bw = _tx.measureText(_ts).width;
        _tx.font = `700 42px "${familyName}"`;
        const _cw = _tx.measureText(_ts).width;
        fontState.widthMultiplier = (_bw > 0) ? Math.max(1.0, _cw / _bw) : 1.0;
      } catch { fontState.widthMultiplier = 1.0; }

      // تحديث واجهة الدروب زون
      if (fontNameEl) fontNameEl.textContent = prettyFontName(file.name);
      if (fontDzInner) fontDzInner.style.display = 'none';
      if (fontAccepted) fontAccepted.style.display = 'flex';

      // إلغاء تحديد بطاقات المعرض
    

      applyFontToStage(familyName);
      // widthMultiplier تغيّر: الحجم الفعّال والسعر يُعاد حسابهما فوراً
      recalcDesignSurcharge();
      showToast('تم تحميل الخط بنجاح.', 'خط مخصص', 'ok');
    } catch {
      fontDropzone.classList.add('shake');
      setTimeout(() => fontDropzone.classList.remove('shake'), 460);
      showToast('تعذّر قراءة ملف الخط. جرّب ملفاً آخر.', 'خطأ', 'error');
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
    fontState.custom = null;
    fontState.widthMultiplier = 1.0;
    if (fontAccepted) fontAccepted.style.display = 'none';
    if (fontDzInner) fontDzInner.style.display = '';
    applyFontToStage('Tajawal');
    recalcDesignSurcharge();
  });

  /* إعادة تعيين كاملة لـ«طلب جديد»: لا خط مخصص يرثه الطلب التالي */
  function resetFont() {
    fontState.custom = null;
    fontState.widthMultiplier = 1.0;
    if (fontAccepted) fontAccepted.style.display = 'none';
    if (fontDzInner) fontDzInner.style.display = '';
    fontState.active = 'Tajawal';
    if (textEl) textEl.style.fontFamily = '"Tajawal", system-ui, sans-serif';
  }

  return { resetFont };
}
