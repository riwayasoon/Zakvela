/* سلايدر الألوان وكاروسيل المقاسات. */
import { state } from './state.js';

export const COLORS = ['أبيض', 'أسود'];
const DOTS = ['white', 'black'];
export const SIZES = ['M', 'L', 'XL', 'XXL'];
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function createSlider(ui) {
  /* ── COLOR / SIZE STATE ── */

  function updateColorState(index) {
    const color = COLORS[index] ?? COLORS[0];
    const dot = DOTS[index] ?? DOTS[0];

    if (ui.fColor) ui.fColor.value = color;
    if (ui.sumColor) ui.sumColor.textContent = color;
    if (ui.sumDot) ui.sumDot.className = `sum-dot ${dot}`;

    if (window.syncDesignMockup) window.syncDesignMockup(index);
  }

  function updateSizeState(index) {
    const size = SIZES[index] ?? SIZES[0];

    if (ui.sizeCurrent) ui.sizeCurrent.textContent = size;
    if (ui.sumSize) ui.sumSize.textContent = size;
  }

  function wrapToArrayIndex(index, length) {
    return ((index % length) + length) % length;
  }

  /* ── SLIDER ── */
  function showSlide(index, animate = true) {
    if (!ui.slides || !ui.slides.length) return;

    state.slide = wrapToArrayIndex(index, ui.slides.length);

    for (let i = 0; i < ui.slides.length; i++) {
      const slide = ui.slides[i];
      const active = i === state.slide;

      slide.style.transition = animate ? 'opacity .45s ease' : 'none';
      slide.style.opacity = active ? '1' : '0';
      slide.style.pointerEvents = active ? 'auto' : 'none';
    }

    if (ui.thumbs && ui.thumbs.length) {
      ui.thumbs.forEach((thumb, i) => {
        thumb.classList.toggle('active', i === state.slide);
      });
    }

    updateColorState(state.slide);
  }

  let lastInkTrigger = 0;

  function triggerSlideInk(direction, toColor) {
    const now = performance.now();
    if (now - lastInkTrigger < 160) return;
    lastInkTrigger = now;

    const isWhite = toColor === 0;
    const fromRight = direction > 0;

    const originX = fromRight ? window.innerWidth + 40 : -40;
    const originY = window.innerHeight * 0.42;
    const baseSize = Math.hypot(window.innerWidth, window.innerHeight) * 2;

    const removeLater = (el, ms) => setTimeout(() => el.remove(), ms);

    const createFx = (styleText) => {
      const el = document.createElement('div');
      el.style.cssText = styleText;
      document.body.appendChild(el);
      return el;
    };

    const ink = createFx(`
      position: fixed;
      left: ${originX}px;
      top: ${originY}px;
      width: ${baseSize}px;
      height: ${baseSize}px;
      border-radius: 50%;
      pointer-events: none;
      z-index: 9998;
      transform: translate(-50%, -50%) scale(0);
      background: ${isWhite
        ? 'radial-gradient(circle, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.07) 36%, rgba(255,255,255,0.02) 58%, transparent 74%)'
        : 'radial-gradient(circle, rgba(0,0,0,0.24) 0%, rgba(20,20,20,0.12) 36%, rgba(0,0,0,0.04) 58%, transparent 74%)'};
      will-change: transform, opacity;
      filter: blur(0.2px);
    `);

    const ripple = createFx(`
      position: fixed;
      left: ${originX}px;
      top: ${originY}px;
      width: 0px;
      height: 0px;
      border-radius: 50%;
      pointer-events: none;
      z-index: 9999;
      transform: translate(-50%, -50%);
      border: 2.5px solid ${isWhite ? 'rgba(255,255,255,0.78)' : 'rgba(180,180,180,0.58)'};
      box-shadow: 0 0 ${isWhite ? '18px rgba(255,255,255,0.35)' : '14px rgba(150,150,150,0.28)'};
      will-change: transform, opacity, width, height;
    `);

    const ringCount = 4;
    for (let i = 0; i < ringCount; i++) {
      const ringAlpha = isWhite ? 0.5 - i * 0.1 : 0.38 - i * 0.08;
      const maxSize = 120 + i * 70;
      const delay = i * 80;

      const ring = createFx(`
        position: fixed;
        left: ${originX}px;
        top: ${originY}px;
        width: 0px;
        height: 0px;
        border-radius: 50%;
        pointer-events: none;
        z-index: 9999;
        transform: translate(-50%, -50%);
        border: 1.5px solid ${isWhite
          ? `rgba(255,255,255,${Math.max(ringAlpha, 0.12)})`
          : `rgba(160,160,160,${Math.max(ringAlpha, 0.1)})`};
        will-change: transform, opacity, width, height;
      `);

      ring.animate(
        [
          { width: '0px', height: '0px', opacity: 1, transform: 'translate(-50%, -50%) scale(0.85)' },
          { width: `${maxSize}px`, height: `${maxSize}px`, opacity: 0, transform: 'translate(-50%, -50%) scale(1)' }
        ],
        {
          duration: 700 + i * 60,
          delay,
          easing: 'cubic-bezier(0.1, 0.6, 0.4, 1)',
          fill: 'forwards'
        }
      );

      removeLater(ring, 950 + delay + i * 60);
    }

    const sparkCount = 7;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (fromRight ? 160 : 20) + (i - sparkCount / 2) * 22;
      const rad = angle * Math.PI / 180;
      const dist = 40 + Math.random() * 55;
      const tx = Math.cos(rad) * dist;
      const ty = Math.sin(rad) * dist;
      const sz = 2.5 + Math.random() * 3.5;

      const spark = createFx(`
        position: fixed;
        left: ${originX}px;
        top: ${originY}px;
        width: ${sz}px;
        height: ${sz}px;
        border-radius: 50%;
        pointer-events: none;
        z-index: 9999;
        background: ${isWhite ? '#fff' : '#aaa'};
        box-shadow: 0 0 ${sz * 2}px ${isWhite ? 'rgba(255,255,255,0.78)' : 'rgba(180,180,180,0.55)'};
        will-change: transform, opacity;
        transform: translate(-50%, -50%) scale(1);
      `);

      spark.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
          {
            transform: `translate(calc(-50% + ${tx * 0.5}px), calc(-50% + ${ty * 0.5}px)) scale(1.35)`,
            opacity: 0.92,
            offset: 0.35
          },
          {
            transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0)`,
            opacity: 0
          }
        ],
        {
          duration: 550 + i * 30,
          delay: i * 18,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards'
        }
      );

      removeLater(spark, 750 + i * 50);
    }

    ink.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0)', opacity: 1 },
        { transform: 'translate(-50%, -50%) scale(0.62)', opacity: 0.72, offset: 0.4 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }
      ],
      {
        duration: 780,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards'
      }
    );

    ripple.animate(
      [
        { width: '0px', height: '0px', opacity: 1 },
        { width: '84px', height: '84px', opacity: 0.9, offset: 0.28 },
        { width: '210px', height: '210px', opacity: 0.25, offset: 0.72 },
        { width: '260px', height: '260px', opacity: 0 }
      ],
      {
        duration: 760,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards'
      }
    );

    setTimeout(() => {
      ink.remove();
      ripple.remove();
    }, 900);
  }

  let slideStartX = 0;
  let slideDragging = false;

  function slideStart(x) {
    slideDragging = true;
    slideStartX = x;
  }

  function slideEnd(x) {
    if (!slideDragging) return;
    slideDragging = false;

    const dx = slideStartX - x;
    const lastIndex = ui.slides.length - 1;

    if (dx > 40 && state.slide < lastIndex) {
      const targetSlide = state.slide + 1;
      triggerSlideInk(1, targetSlide);
      showSlide(targetSlide, true);
    } else if (dx < -40 && state.slide > 0) {
      const targetSlide = state.slide - 1;
      triggerSlideInk(-1, targetSlide);
      showSlide(targetSlide, true);
    }
  }

  function bindSlideEvents() {
    const startFromMouse = e => {
      e.preventDefault();
      slideStart(e.clientX);
    };

    const startFromTouch = e => {
      if (!e.touches || !e.touches[0]) return;
      slideStart(e.touches[0].clientX);
    };

    if (ui.wrap) {
      ui.wrap.addEventListener('mousedown', startFromMouse);
      ui.wrap.addEventListener('touchstart', startFromTouch, { passive: true });
    }

    window.addEventListener('mouseup', e => slideEnd(e.clientX));
    window.addEventListener('touchend', e => {
      if (e.changedTouches?.[0]) slideEnd(e.changedTouches[0].clientX);
    });

    if (ui.thumbRow) {
      ui.thumbRow.addEventListener('mousedown', startFromMouse);
      ui.thumbRow.addEventListener('touchstart', startFromTouch, { passive: true });
    }
  }
  bindSlideEvents();


  /* ── SIZE CAROUSEL ──
     موضع مستمر واحد (pos) يقود الدوائر الأربع، بفيزياء نابض واستيفاء إطارات
     كالسحب للتحديث: تكامل بزمن ثابت 1/240s، زخم من سرعة الإصبع،
     التفاف دائري متماثل، ورسم بتحويلات GPU فقط (transform/opacity). */
  const sizeItems = SIZES.map(s => {
    const el = document.createElement('div');
    el.className = 'size-item';
    el.textContent = s;
    el.style.transition = 'none';
    ui.carousel?.appendChild(el);
    return el;
  });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PX_PER_SIZE = 120;

  let pos = state.size;      // الموضع الحالي المستمر (بوحدة المقاس)
  let posV = 0;              // سرعة النابض (مقاس/ثانية)
  let posTarget = state.size;
  let sizeRaf = null, sizeLastT = 0, sizeAcc = 0;
  const SIZE_STEP_T = 1 / 240;
  const SIZE_K = 170;
  const SIZE_C = 2 * Math.sqrt(SIZE_K) * 0.92;

  let dragging = false, dragId = null, dragStartX = 0, dragStartPos = 0;
  let dragMoved = 0, fingerV = 0, lastX = 0, lastMoveT = 0;

  const wrapRel = r => {
    let rel = ((r % SIZES.length) + SIZES.length) % SIZES.length;
    if (rel > SIZES.length / 2) rel -= SIZES.length;
    return rel; // (-2, 2]
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  // منحنى على |rel|: قيم عند 0 و1 و2 مطابقة للأحجام/الشفافية السابقة
  const curve = (a, v0, v1, v2) => a <= 1 ? lerp(v0, v1, a) : lerp(v1, v2, a - 1);

  function renderSizes() {
    const spacing = window.innerWidth <= 640 ? 100 : 130;
    const far = window.innerWidth <= 640 ? 65 : 80;
    sizeItems.forEach((el, i) => {
      const rel = wrapRel(i - pos);
      const a = Math.abs(rel);
      const tx = Math.sign(rel) * (spacing * Math.min(a, 1) + far * Math.max(a - 1, 0));
      const sc = curve(a, 1, 0.59, 0.325);
      let op = curve(a, 1, 0.45, 0.2);
      if (a > 1.8) op *= (2 - a) / 0.2; // إخفاء قفزة الالتفاف عند الطرف
      el.style.transform = `translateX(${tx.toFixed(1)}px) scale(${sc.toFixed(3)}) translateZ(0)`;
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(10 - Math.round(a * 3));
      el.classList.toggle('pos-0', a < 0.5);
    });
    const nearest = wrapToArrayIndex(Math.round(pos), SIZES.length);
    if (nearest !== state.size) {
      state.size = nearest;
      updateSizeState(nearest);
    }
  }

  function sizeLoop(now) {
    sizeRaf = null;
    const dt = Math.min((now - sizeLastT) / 1000, 0.05);
    sizeLastT = now;
    sizeAcc += dt;
    while (sizeAcc >= SIZE_STEP_T) {
      posV += (SIZE_K * (posTarget - pos) - SIZE_C * posV) * SIZE_STEP_T;
      pos += posV * SIZE_STEP_T;
      sizeAcc -= SIZE_STEP_T;
    }
    renderSizes();
    if (!dragging && Math.abs(posTarget - pos) < 0.001 && Math.abs(posV) < 0.01) {
      pos = posTarget; posV = 0;
      renderSizes();
      return;
    }
    sizeRaf = requestAnimationFrame(sizeLoop);
  }
  function kickSizes() {
    if (sizeRaf) return;
    sizeLastT = performance.now();
    sizeAcc = 0;
    sizeRaf = requestAnimationFrame(sizeLoop);
  }
  function snapSizes() {
    if (sizeRaf) cancelAnimationFrame(sizeRaf);
    sizeRaf = null;
    pos = posTarget; posV = 0;
    renderSizes();
  }

  function goToSize(index, animate = true) {
    posTarget = pos + wrapRel(wrapToArrayIndex(index, SIZES.length) - pos);
    if (!animate || reducedMotion) { snapSizes(); return; }
    kickSizes();
  }
  function renderSizeCarousel(animate = true) {
    if (!animate) { posTarget = state.size; snapSizes(); return; }
    renderSizes();
  }

  function sizeEnd(cancelled) {
    if (!dragging) return;
    dragging = false;
    dragId = null;
    ui.carousel?.classList.remove('dragging');
    if (performance.now() - lastMoveT > 80) fingerV = 0; // سرعة قديمة لا تُحسب زخماً
    if (cancelled || dragMoved < 6) {
      // نقرة على دائرة جانبية تختارها، ونقرة المركز لا تفعل شيئاً
      posTarget = Math.round(posTarget);
    } else {
      // إسقاط بالزخم: قد يتجاوز أكثر من مقاس بسحبة قوية
      posTarget = Math.round(pos + fingerV * 0.22);
      posV = clamp(fingerV, -6, 6);
    }
    if (reducedMotion) { snapSizes(); return; }
    kickSizes();
  }

  if (ui.carousel) {
    ui.carousel.addEventListener('pointerdown', e => {
      if (dragging) return;
      dragging = true;
      dragId = e.pointerId;
      dragStartX = lastX = e.clientX;
      dragStartPos = posTarget;
      dragMoved = 0;
      fingerV = 0;
      lastMoveT = performance.now();
      ui.carousel.classList.add('dragging');
      ui.carousel.setPointerCapture?.(e.pointerId);
    });
    ui.carousel.addEventListener('pointermove', e => {
      if (!dragging || e.pointerId !== dragId) return;
      const now = performance.now();
      const dt = (now - lastMoveT) / 1000;
      if (dt > 0) {
        fingerV = fingerV * 0.7 + (-(e.clientX - lastX) / PX_PER_SIZE / dt) * 0.3;
        lastX = e.clientX;
        lastMoveT = now;
      }
      dragMoved = Math.max(dragMoved, Math.abs(e.clientX - dragStartX));
      posTarget = dragStartPos - (e.clientX - dragStartX) / PX_PER_SIZE;
      if (reducedMotion) { snapSizes(); return; }
      kickSizes();
    });
    ui.carousel.addEventListener('pointerup', e => {
      if (e.pointerId !== dragId) return;
      if (dragMoved < 6) {
        // تحديد الدائرة المنقورة من موضعها الحالي
        const rect = ui.carousel.getBoundingClientRect();
        const rel = (e.clientX - (rect.left + rect.width / 2)) / (window.innerWidth <= 640 ? 100 : 130);
        posTarget = Math.round(pos + clamp(rel, -1, 1));
      }
      sizeEnd(false);
    });
    ui.carousel.addEventListener('pointercancel', e => {
      if (e.pointerId === dragId) sizeEnd(true);
    });
  }
  renderSizes();


  return { showSlide, goToSize, renderSizeCarousel };
}
