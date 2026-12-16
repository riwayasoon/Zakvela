/* عدسة تكبير الاستوديو: تظهر عند نص/صورة صغيرين جداً على المسرح. */
import { fontState } from './studio-font.js?v=4274e2df';

export function createZoomLens({ stage, textLayer, imageLayer, imageLayerImg, getState }) {
/* ── ZOOM LENS ── */
const ZOOM_FACTOR = 3.5;
const ZOOM_PX = 132;

function shouldShowLens(s) {
  const hasSmallText = (s.text||'').trim().length > 0 && s.fontSize < 10;
  const hasSmallImg  = s.designOnShirtEnabled && s.imgScalePct < 25;
  return hasSmallText || hasSmallImg;
}

function renderZoomLens() {
  const zoomLens   = document.getElementById('tdzZoomLens');
  const zoomCanvas = document.getElementById('tdzZoomCanvas');
  if (!zoomLens || !zoomCanvas || !stage) return;
  const s = getState();
    if (!shouldShowLens(s)) { zoomLens.style.display = 'none'; return; }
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
  const focusX = (s.designOnShirtEnabled && s.imgScalePct < 25) ? s.imgPosXPct : s.posXPct;
  const focusY = (s.designOnShirtEnabled && s.imgScalePct < 25) ? s.imgPosYPct : s.posYPct;
  const dynamicZoom = Math.max(ZOOM_FACTOR, 30 / Math.max(1, s.fontSize));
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
  if (s.designOnShirtEnabled && imageLayerImg?.complete && imageLayerImg.naturalWidth && imageLayer?.style.display !== 'none') {
    const lr = imageLayer.getBoundingClientRect();
    ctx.drawImage(imageLayerImg,
  (lr.left - sRect.left - areaX) * dynamicZoom,
      (lr.top  - sRect.top  - areaY) * dynamicZoom,
      lr.width * dynamicZoom, lr.height * dynamicZoom);
  }
  const textVal = (s.text||'').trim();
  if (textVal && textLayer) {
    const tr = textLayer.getBoundingClientRect();
    ctx.save();
    ctx.font = `700 ${Math.round(s.fontSize * dynamicZoom)}px "${fontState.custom||fontState.active||'Tajawal'}", Tajawal, sans-serif`;
    ctx.fillStyle = s.currentColor === 'black' ? '#fff' : '#111';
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

  return { renderZoomLens, shouldShowLens: () => shouldShowLens(getState()) };
}
