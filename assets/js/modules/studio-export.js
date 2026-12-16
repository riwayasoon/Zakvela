/* تصدير تصميم الاستوديو صورة كما يظهر على المسرح تماماً، مع تخزين
   مؤقت بمفتاح حالة التصميم حتى لا يُعاد الرسم بلا تغيّر.
   فشل التصدير مع وجود محتوى يرمي خطأ صريحاً — لا null صامتة تُرسل
   الطلب بلا معاينة وربما برسوم. */
import { fontState } from './studio-font.js?v=f2a91487';

export function createStudioExport({ getState, shirtImages }) {
/* ── EXPORT / SAVE STATE ── */
const EXPORT_SIZE = 1600;
const MAX_EXPORT_BYTES = 2 * 1024 * 1024;
let exportLock = false;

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
  const s = getState();
  return JSON.stringify({
    color: s.currentColor,
    text: (s.text || '').trim(),
    fontSize: s.fontSize,
    posXPct: s.posXPct,
    posYPct: s.posYPct,
    designOnShirtEnabled: s.designOnShirtEnabled,
    imgPosXPct: s.imgPosXPct,
    imgPosYPct: s.imgPosYPct,
    imgScalePct: s.imgScalePct,
    imageSrc: s.imageSrc || '',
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

const s = getState();
const text = (s.text || '').trim();
const hasImage = !!(s.designOnShirtEnabled && imageEl?.src);
if (!text && !hasImage) throw new Error('NO_EXPORT_CONTENT');

if (document.fonts?.ready) {
  try { await document.fonts.ready; } catch {}
}
const exportFamily = fontState.custom || fontState.active || 'Tajawal';
await document.fonts.load(`700 ${Math.max(8, Math.round(s.fontSize))}px "${exportFamily}"`).catch(() => {});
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
const shirt = await tdzLoadImageCached(shirtImages[s.currentColor]);
const shirtRect = shirtEl.getBoundingClientRect();
const shirtBoxX = ((shirtRect.left - stageRect.left) / stageRect.width) * EXPORT_SIZE;
const shirtBoxY = ((shirtRect.top - stageRect.top) / stageRect.height) * EXPORT_SIZE;
const shirtBoxW = (shirtRect.width / stageRect.width) * EXPORT_SIZE;
const shirtBoxH = (shirtRect.height / stageRect.height) * EXPORT_SIZE;
tdzDrawContain(ctx, shirt, shirtBoxX, shirtBoxY, shirtBoxW, shirtBoxH);

// الصورة المرفوعة فوق التيشرت كما تظهر الآن — فشل تحميلها فشل تصدير صريح
if (hasImage) {
    const overlay = await tdzLoadImage(imageEl.src);
    const layerRect = imageLayerEl.getBoundingClientRect();
    const layerBoxX = ((layerRect.left - stageRect.left) / stageRect.width) * EXPORT_SIZE;
    const layerBoxY = ((layerRect.top - stageRect.top) / stageRect.height) * EXPORT_SIZE;
    const layerBoxW = (layerRect.width / stageRect.width) * EXPORT_SIZE;
    const layerBoxH = (layerRect.height / stageRect.height) * EXPORT_SIZE;
    tdzDrawContain(ctx, overlay, layerBoxX, layerBoxY, layerBoxW, layerBoxH);
}

// النص كما يظهر للمستخدم الآن
if (text) {
  const textRect = textLayerEl.getBoundingClientRect();
  const textCenterX = (((textRect.left - stageRect.left) + textRect.width / 2) / stageRect.width) * EXPORT_SIZE;
  const textCenterY = (((textRect.top - stageRect.top) + textRect.height / 2) / stageRect.height) * EXPORT_SIZE;

  const textStyle = getComputedStyle(textElLive);
  const liveFontSize = parseFloat(textStyle.fontSize) || s.fontSize;
  const liveLineHeight = parseFloat(textStyle.lineHeight) || liveFontSize * 1.15;

  const scale = EXPORT_SIZE / stageRect.width;
  const exportFontSize = Math.max(8, Math.round(liveFontSize * scale));
  const exportLineHeight = liveLineHeight * scale;

  const maxLineWidth = Math.max(40, ((textRect.width - 12) / stageRect.width) * EXPORT_SIZE);

  ctx.save();
  const exportFamily = fontState.custom || fontState.active || 'Tajawal';
  
ctx.font = `700 ${exportFontSize}px "${exportFamily}", Tajawal, system-ui, sans-serif`;
  ctx.fillStyle = s.currentColor === 'black' ? '#ffffff' : '#111111';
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

// PNG أولاً؛ إن تجاوز سقف الحجم فJPEG عالي الجودة (الخلفية معتمة أصلاً
// لأن التيشرت مرسوم، فلا شفافية تُفقد) بدل إرسال صورة ضخمة للخادم.
const png = canvas.toDataURL('image/png');
if (png.length * 3 / 4 <= MAX_EXPORT_BYTES) return png;
for (const quality of [0.9, 0.82, 0.74]) {
  const jpeg = canvas.toDataURL('image/jpeg', quality);
  if (jpeg.length * 3 / 4 <= MAX_EXPORT_BYTES) return jpeg;
}
throw new Error('EXPORT_TOO_LARGE');
}

async function getFinalTextDesignImage(force = false) {
const hiddenOut = document.getElementById('fTextDesignImage');
const key = getExportKey();

if (!force && hiddenOut?.value && hiddenOut.dataset.exportKey === key) {
  return hiddenOut.value;
}

if (exportLock && !force) {
  if (hiddenOut?.value) return hiddenOut.value;
  throw new Error('EXPORT_IN_PROGRESS');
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
  if (err?.message === 'NO_EXPORT_CONTENT') return null; // لا محتوى أصلاً
  throw err;
} finally {
  exportLock = false;
}
}
  return { exportDesignPNG, getFinalTextDesignImage };
}
