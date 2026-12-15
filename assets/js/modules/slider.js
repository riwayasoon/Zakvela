/* سلايدر الألوان وكاروسيل المقاسات. */
import { state } from './state.js';

export const COLORS = ['أبيض', 'أسود'];
const DOTS = ['white', 'black'];
export const SIZES = ['M', 'L', 'XL', 'XXL'];
const SIZE_STEP = 150;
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


  /* ── SIZE CAROUSEL ── */
  const sizeItems = SIZES.map(s => {
    const el = document.createElement('div');
    el.className = 'size-item';
    el.textContent = s;
    ui.carousel?.appendChild(el);
    return el;
  });

  function getRelativeSizeIndex(i) {
    let rel = wrapToArrayIndex(i - state.size, sizeItems.length);
    if (rel > sizeItems.length / 2) rel -= sizeItems.length;
    return rel;
  }

  function setSizeItemState(el, rel, animate) {
    el.className = 'size-item';

    if      (rel ===  0) el.classList.add('pos-0');
    else if (rel ===  1) el.classList.add('pos-1');
    else if (rel === -1) el.classList.add('pos-neg1');
    else if (rel ===  2) el.classList.add('pos-2');
    else if (rel === -2) el.classList.add('pos-neg2');
    else                 el.classList.add('pos-hidden');

    if (!animate) {
      el.style.transition = 'none';
      requestAnimationFrame(() => {
        el.style.transition = '';
      });
    }
  }

  function renderSizeCarousel(animate = true) {
    sizeItems.forEach((el, i) => {
      setSizeItemState(el, getRelativeSizeIndex(i), animate);
    });

    updateSizeState(state.size);
  }

  function goToSize(index, animate = true) {
    state.size = wrapToArrayIndex(index, SIZES.length);
    renderSizeCarousel(animate);
  }

  function applyDragOffset(frac) {
    sizeItems.forEach((el, i) => {
      const rel = getRelativeSizeIndex(i);
      const adjRel = rel - frac;

      el.className = 'size-item';
      el.style.transition = 'none';

      let tx, sc, op;

      if (adjRel >= -0.5 && adjRel <= 0.5) {
        const t = adjRel;
        tx = 130 * t;
        sc = t >= 0 ? clamp(1 - 0.15 * t, 0.85, 1) : clamp(1 + 0.15 * t, 0.85, 1);
        op = t >= 0 ? clamp(1 - 0.55 * t, 0.45, 1) : clamp(1 + 0.55 * t, 0.45, 1);
      } else if (adjRel > 0.5 && adjRel <= 1.5) {
        const t = adjRel - 1;
        tx = 130 + 80 * t;
        sc = clamp(0.85 - 0.2 * t, 0.65, 0.85);
        op = clamp(0.45 - 0.25 * t, 0.2, 0.45);
      } else if (adjRel < -0.5 && adjRel >= -1.5) {
        const t = -(adjRel + 1);
        tx = -130 - 80 * t;
        sc = clamp(0.85 - 0.2 * t, 0.65, 0.85);
        op = clamp(0.45 - 0.25 * t, 0.2, 0.45);
      } else {
        el.style.opacity = 0;
        return;
      }

      if (window.innerWidth <= 640) tx *= 0.77;

      el.style.transform = `translateX(${tx}px) scale(${sc}) translateZ(0)`;
      el.style.opacity = op;
      el.style.filter = 'none';
      el.style.zIndex = adjRel === 0 ? 10 : (Math.abs(adjRel) < 1 ? 5 : 2);
    });
  }

  let sizeStartX = 0;
  let sizeDragging = false;
  let dragRel = 0;
  let sizeVelocity = 0;
  let sizeLastX = 0;
  let sizeLastTime = 0;
  let sizeAnimRAF = null;

  function sizeStart(x) {
    sizeDragging = true;
    sizeStartX = x;
    sizeLastX = x;
    sizeLastTime = performance.now();
    sizeVelocity = 0;
    dragRel = 0;

    cancelAnimationFrame(sizeAnimRAF);
    ui.carousel?.classList.add('dragging');
  }

  function sizeMove(x) {
    if (!sizeDragging) return;

    const now = performance.now();
    const dt = now - sizeLastTime || 1;

    sizeVelocity = (x - sizeLastX) / dt;
    sizeLastX = x;
    sizeLastTime = now;

    dragRel = (sizeStartX - x) / SIZE_STEP;
    applyDragOffset(dragRel);
  }

  function sizeEnd() {
    if (!sizeDragging) return;
    sizeDragging = false;
    ui.carousel?.classList.remove('dragging');

    const momentumBoost = -sizeVelocity * 0.18;
    const totalRel = dragRel + momentumBoost;
    const steps = Math.round(totalRel);
    const clampedSteps = Math.sign(steps) * Math.min(Math.abs(steps), 1);

    if (clampedSteps !== 0) {
      goToSize(state.size + clampedSteps, true);
    } else {
      goToSize(state.size, true);
    }

    dragRel = 0;
    sizeVelocity = 0;
  }

  function bindSizeEvents() {
    if (!ui.carousel) return;

    ui.carousel.addEventListener('mousedown', e => {
      e.preventDefault();
      sizeStart(e.clientX);
    });

    window.addEventListener('mousemove', e => sizeMove(e.clientX));
    window.addEventListener('mouseup', () => sizeEnd());

    ui.carousel.addEventListener('touchstart', e => {
      if (e.touches?.[0]) sizeStart(e.touches[0].clientX);
    }, { passive: true });

    window.addEventListener('touchmove', e => {
      if (sizeDragging && e.touches?.[0]) sizeMove(e.touches[0].clientX);
    }, { passive: true });

    window.addEventListener('touchend', () => sizeEnd());
  }
  bindSizeEvents();


  return { showSlide, goToSize, renderSizeCarousel };
}
