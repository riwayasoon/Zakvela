/* ══════════════════════════════════════════════
   ⚙️  CONFIG — عدّل هنا فقط
══════════════════════════════════════════════ */
const CFG = {
  // مجلد الصور لكل لون (مسار نسبي من موقع HTML)
  dirs: {
    white: 'images/360/white/',
    black: 'images/360/black/',
  },
  // نمط اسم الملف — {n} يُستبدل برقم الإطار (مع صفر بادئ)
  filePattern: 'frame-{n}.webp',
  // عدد أرقام الترقيم  (001 = 3)
  digits: 3,
  // عدد الإطارات الإجمالي لكل لون
  totalFrames: 72,
  // سرعة Auto-Spin (ms بين إطارين)
  spinInterval: 55,
  // حد الـ momentum (كلما زاد كلما انزلق أكثر)
  momentumFactor: 0.88,
  // بيكسل لكل إطار أثناء السحب
  pxPerFrame: 12,
  // حد الـ zoom
  minZoom: 1,
  maxZoom: 4,
};

/* ══════════════════════════════════════════════
   STATE
══════════════════════════════════════════════ */
let frame      = 0;
let color      = 'white';
let autoSpin   = false;
let autoRaf    = null;
let lastAutoTs = 0;

let isDragging  = false;
let dragStartX  = 0;
let dragStartF  = 0;
let dragLastX   = 0;
let dragVel     = 0;   // velocity for momentum
let momentumRaf = null;

let zoomLevel  = 1;
let panX       = 0;
let panY       = 0;
let isPanning  = false;
let panStartX  = 0;
let panStartY  = 0;
let panOriginX = 0;
let panOriginY = 0;

// pinch-to-zoom
let pinchDist0 = 0;
let pinchZoom0 = 1;

// frames cache: { white: [Image,...], black: [...] }
const cache = { white: [], black: [] };
let loadedCount = { white: 0, black: 0 };
let totalFrames = CFG.totalFrames;

/* ══════════════════════════════════════════════
   DOM
══════════════════════════════════════════════ */
const viewer      = document.getElementById('viewer');
const frameImg    = document.getElementById('frameImg');
const loaderWrap  = document.getElementById('loaderWrap');
const loaderBar   = document.getElementById('loaderBar');
const loaderPct   = document.getElementById('loaderPct');
const placeholder = document.getElementById('placeholder');
const scrubWrap   = document.getElementById('scrubWrap');
const scrubFill   = document.getElementById('scrubFill');
const scrubThumb  = document.getElementById('scrubThumb');
const scrubLabel  = document.getElementById('scrubLabel');
const infoDeg     = document.getElementById('infoDeg');
const infoColor   = document.getElementById('infoColor');
const dragHint    = document.getElementById('dragHintOverlay');
const zoomBadge   = document.getElementById('zoomBadge');
const zoomPct     = document.getElementById('zoomPct');
const ambTop      = document.getElementById('ambTop');
const autoBtn     = document.getElementById('autoBtn');
const autoTxt     = document.getElementById('autoTxt');

/* ══════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════ */
function padNum(n, digits){
  return String(n).padStart(digits, '0');
}
function framePath(col, idx){
  // idx: 0-based
  const n = padNum(idx + 1, CFG.digits);
  return CFG.dirs[col] + CFG.filePattern.replace('{n}', n);
}
function clamp(v, min, max){ return Math.min(max, Math.max(min, v)); }
function wrapFrame(f){ return ((f % totalFrames) + totalFrames) % totalFrames; }

/* ══════════════════════════════════════════════
   PRELOAD
══════════════════════════════════════════════ */
function preloadColor(col, onProgress, onDone){
  cache[col] = new Array(totalFrames).fill(null);
  loadedCount[col] = 0;
  let done = 0;

  for(let i = 0; i < totalFrames; i++){
    const img = new Image();
    img.onload = () => {
      cache[col][i] = img;
      done++;
      loadedCount[col] = done;
      onProgress(done / totalFrames);
      if(done === totalFrames) onDone();
    };
    img.onerror = () => {
      done++;
      loadedCount[col] = done;
      onProgress(done / totalFrames);
      if(done === totalFrames) onDone();
    };
    img.src = framePath(col, i);
  }
}

function startLoad(){
  // Load white first, then black
  let phase = 0;

  function updateProgress(pct){
    const overall = (phase * 0.5 + pct * 0.5) * 100;
    loaderBar.style.width = overall.toFixed(0) + '%';
    loaderPct.textContent = overall.toFixed(0) + '%';
  }

  preloadColor('white',
    p => updateProgress(p),
    () => {
      phase = 1;
      // check if any white frame loaded
      const hasFrames = cache['white'].some(img => img && img.complete && img.naturalWidth > 0);
      if(!hasFrames){
        // No images found — show placeholder
        loaderWrap.classList.add('done');
        if (placeholder) placeholder.style.display = 'flex';
        return;
      }
      if (placeholder) placeholder.style.display = 'none';
      frameImg.classList.remove('hidden');
      renderFrame(0);
      // Now load black
      preloadColor('black',
        p => updateProgress(p),
        () => {
          loaderWrap.classList.add('done');
        }
      );
    }
  );
}

/* ══════════════════════════════════════════════
   RENDER
══════════════════════════════════════════════ */
function renderFrame(f){
  frame = wrapFrame(f);
  const img = cache[color][frame];
  if(img && img.naturalWidth > 0){
    frameImg.src = img.src;
    frameImg.classList.remove('hidden');
  }

  // update UI
  const deg = Math.round(frame * (360 / totalFrames));
  infoDeg.textContent = deg + '°';
  updateScrub();
}

function updateScrub(){
  const trackW = scrubWrap.offsetWidth;
  const thumbW = scrubThumb.offsetWidth;
  const maxL   = trackW - thumbW - 10;
  const pct    = frame / totalFrames;
  const left   = 5 + pct * maxL;
  scrubThumb.style.left = left.toFixed(1) + 'px';
  scrubFill.style.width = (left + thumbW / 2) + 'px';
  scrubWrap.setAttribute('aria-valuenow', String(Math.round(frame * (360 / totalFrames))));
}

/* ══════════════════════════════════════════════
   ZOOM & PAN
══════════════════════════════════════════════ */
function applyTransform(){
  frameImg.style.transform =
    `translate(${panX}px,${panY}px) scale(${zoomLevel})`;
  zoomPct.textContent = Math.round(zoomLevel * 100) + '%';
  if(zoomLevel > 1){
    zoomBadge.classList.add('show');
  } else {
    zoomBadge.classList.remove('show');
    panX = 0; panY = 0;
    frameImg.style.transform = `scale(1)`;
  }
}

function doZoom(delta){
  zoomLevel = clamp(zoomLevel + delta, CFG.minZoom, CFG.maxZoom);
  applyTransform();
}

function resetZoom(){
  zoomLevel = 1; panX = 0; panY = 0;
  applyTransform();
}

/* ══════════════════════════════════════════════
   DRAG TO SPIN
══════════════════════════════════════════════ */
function onDragStart(x, y){
  if(zoomLevel > 1){
    // pan mode
    isPanning = true;
    panStartX = x; panStartY = y;
    panOriginX = panX; panOriginY = panY;
    return;
  }
  cancelMomentum();
  isDragging = true;
  dragStartX = x; dragLastX = x;
  dragStartF = frame;
  dragVel = 0;
  if(autoSpin) toggleAuto();
  scrubLabel.classList.add('fade');
  dragHint.classList.add('fade');
}

function onDragMove(x, y){
  if(isPanning){
    panX = panOriginX + (x - panStartX);
    panY = panOriginY + (y - panStartY);
    applyTransform();
    return;
  }
  if(!isDragging) return;
  dragVel = x - dragLastX;
  dragLastX = x;
  const dx     = dragStartX - x;
  const df     = Math.round(dx / CFG.pxPerFrame);
  renderFrame(dragStartF + df);
}

function onDragEnd(){
  if(isPanning){ isPanning = false; return; }
  if(!isDragging) return;
  isDragging = false;
  startMomentum(dragVel);
}

function startMomentum(vel){
  cancelMomentum();
  let v = -vel / CFG.pxPerFrame;
  function step(){
    if(Math.abs(v) < 0.05) return;
    frame = wrapFrame(frame + v);
    renderFrame(frame);
    v *= CFG.momentumFactor;
    momentumRaf = requestAnimationFrame(step);
  }
  momentumRaf = requestAnimationFrame(step);
}
function cancelMomentum(){
  if(momentumRaf){ cancelAnimationFrame(momentumRaf); momentumRaf = null; }
}

/* ══════════════════════════════════════════════
   AUTO SPIN
══════════════════════════════════════════════ */
function autoLoop(ts){
  if(!autoSpin) return;
  if(ts - lastAutoTs >= CFG.spinInterval){
    frame = wrapFrame(frame + 1);
    renderFrame(frame);
    lastAutoTs = ts;
  }
  autoRaf = requestAnimationFrame(autoLoop);
}

function toggleAuto(){
  autoSpin = !autoSpin;
  if(autoSpin){
    autoBtn.classList.add('on');
    autoTxt.textContent = 'إيقاف';
    cancelMomentum();
    autoRaf = requestAnimationFrame(autoLoop);
  } else {
    autoBtn.classList.remove('on');
    autoTxt.textContent = 'دوران تلقائي';
    if(autoRaf){ cancelAnimationFrame(autoRaf); autoRaf = null; }
  }
}

/* ══════════════════════════════════════════════
   COLOR SWITCH
══════════════════════════════════════════════ */
function setColor(c, el){
  color = c;
  document.querySelectorAll('.cdot').forEach(d => {
    d.classList.remove('active');
    d.setAttribute('aria-pressed', 'false');
  });
  el.classList.add('active');
  el.setAttribute('aria-pressed', 'true');
  infoColor.textContent = c === 'white' ? 'أبيض' : 'أسود';
  ambTop.style.opacity = c === 'white' ? '.9' : '.3';
  renderFrame(frame);
}

/* ══════════════════════════════════════════════
   EVENTS — VIEWER
══════════════════════════════════════════════ */
// Mouse
viewer.addEventListener('mousedown', e=>{
  e.preventDefault();
  onDragStart(e.clientX, e.clientY);
});
window.addEventListener('mousemove', e=>{ onDragMove(e.clientX, e.clientY); });
window.addEventListener('mouseup',   ()=>{ onDragEnd(); });

// Wheel zoom
viewer.addEventListener('wheel', e=>{
  e.preventDefault();
  const delta = e.deltaY > 0 ? -0.15 : 0.15;
  zoomLevel = clamp(zoomLevel + delta, CFG.minZoom, CFG.maxZoom);
  applyTransform();
}, { passive: false });

// Double-tap / double-click reset zoom
let lastTap = 0;
viewer.addEventListener('dblclick', ()=>{ zoomLevel > 1 ? resetZoom() : doZoom(1); });
viewer.addEventListener('touchstart', e=>{
  const now = Date.now();
  if(now - lastTap < 300 && e.touches.length === 1){
    zoomLevel > 1 ? resetZoom() : doZoom(1);
  }
  lastTap = now;

  if(e.touches.length === 1){
    onDragStart(e.touches[0].clientX, e.touches[0].clientY);
  }
  if(e.touches.length === 2){
    // pinch start
    isDragging = false;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchDist0 = Math.hypot(dx, dy);
    pinchZoom0 = zoomLevel;
  }
}, { passive: true });

window.addEventListener('touchmove', e=>{
  if(e.touches.length === 2){
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    zoomLevel = clamp(pinchZoom0 * (dist / pinchDist0), CFG.minZoom, CFG.maxZoom);
    applyTransform();
    return;
  }
  if(e.touches.length === 1){
    onDragMove(e.touches[0].clientX, e.touches[0].clientY);
  }
}, { passive: true });

window.addEventListener('touchend', ()=>{ onDragEnd(); });

/* ══════════════════════════════════════════════
   SCRUB BAR drag
══════════════════════════════════════════════ */
let scrubDragging = false;
let scrubStartX = 0;
let scrubStartF = 0;

scrubWrap.addEventListener('mousedown', e=>{
  e.preventDefault();
  scrubDragging = true;
  scrubStartX = e.clientX;
  scrubStartF = frame;
  if(autoSpin) toggleAuto();
  cancelMomentum();
});
window.addEventListener('mousemove', e=>{
  if(!scrubDragging) return;
  const dx = e.clientX - scrubStartX;
  const df = Math.round(dx / (scrubWrap.offsetWidth / totalFrames));
  renderFrame(scrubStartF + df);
});
window.addEventListener('mouseup', ()=>{ scrubDragging = false; });

scrubWrap.addEventListener('touchstart', e=>{
  scrubDragging = true;
  scrubStartX = e.touches[0].clientX;
  scrubStartF = frame;
  if(autoSpin) toggleAuto();
  cancelMomentum();
}, { passive: true });
window.addEventListener('touchmove', e=>{
  if(!scrubDragging) return;
  const dx = e.touches[0].clientX - scrubStartX;
  const df = Math.round(dx / (scrubWrap.offsetWidth / totalFrames));
  renderFrame(scrubStartF + df);
}, { passive: true });
window.addEventListener('touchend', ()=>{ scrubDragging = false; });

/* ══════════════════════════════════════════════
   RESIZE
══════════════════════════════════════════════ */
window.addEventListener('resize', ()=>{ updateScrub(); });

/* ══════════════════════════════════════════════
   EXPOSE GLOBALS
══════════════════════════════════════════════ */
const SPIN_ACTIONS = {
  'zoom-in': () => doZoom(0.25),
  'zoom-out': () => doZoom(-0.25),
  'zoom-reset': () => resetZoom(),
  'color-white': el => setColor('white', el),
  'color-black': el => setColor('black', el),
  'toggle-auto': () => toggleAuto(),
};
document.querySelectorAll('[data-action]').forEach(el => {
  el.addEventListener('click', () => SPIN_ACTIONS[el.dataset.action]?.(el));
  // عناصر div تفاعلية: Enter/Space كالأزرار الحقيقية
  if (el.tagName !== 'BUTTON') {
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        SPIN_ACTIONS[el.dataset.action]?.(el);
      }
    });
  }
});
// شريط الدوران بلوحة المفاتيح: أسهم = إطار، Home/End = بداية/نهاية
scrubWrap.addEventListener('keydown', e => {
  const step = { ArrowLeft: 1, ArrowRight: -1, ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (step) { e.preventDefault(); renderFrame(frame + step); }
  else if (e.key === 'Home') { e.preventDefault(); renderFrame(0); }
  else if (e.key === 'End') { e.preventDefault(); renderFrame(totalFrames - 1); }
});

/* ══════════════════════════════════════════════
   INIT
══════════════════════════════════════════════ */
startLoad();
