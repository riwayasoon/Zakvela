/* سلايدر الألوان وكاروسيل المقاسات. */
import { state } from './state.js?v=96355c04';
import { CatalogEvents, emitCatalogEvent } from './events.js?v=65af0e83';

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

    // الاستوديو يتزامن عبر عقد الأحداث (events.js) لا window
    emitCatalogEvent(CatalogEvents.COLOR_CHANGED, { index });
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
  const sizeItems = SIZES.map((s, i) => {
    const el = document.createElement('div');
    el.className = 'size-item';
    el.textContent = s;
    el.style.transition = 'none';
    // وصول لوحة المفاتيح وقارئ الشاشة: مجموعة راديو بمقاس واحد مختار
    el.setAttribute('role', 'radio');
    el.setAttribute('aria-label', `مقاس ${s}`);
    el.setAttribute('aria-checked', i === state.size ? 'true' : 'false');
    el.dataset.sizeIndex = String(i);
    el.tabIndex = i === state.size ? 0 : -1;
    ui.carousel?.appendChild(el);
    return el;
  });
  if (ui.carousel) {
    ui.carousel.setAttribute('role', 'radiogroup');
    ui.carousel.setAttribute('aria-label', 'اختر المقاس');
  }
  let ariaSizeIndex = state.size;
  function syncSizeAria(index) {
    if (index === ariaSizeIndex) return;
    ariaSizeIndex = index;
    sizeItems.forEach((el, i) => {
      el.setAttribute('aria-checked', i === index ? 'true' : 'false');
      el.tabIndex = i === index ? 0 : -1;
    });
  }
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

  /* ── كرات بلور أسود بإضاءة WebGL حقيقية ──
     سطح كرة رياضي لكل بكسل: Diffuse + Specular + Fresnel + انعكاس بيئة،
     مصدر ضوء واحد، وظل تماس. يرسم فقط عند تغيّر الموضع. */
  const crystal = (() => {
    if (!ui.carousel) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'size-crystal';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) return null;
    const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
    const fs = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform vec2 uRes;
      uniform vec4 uS[4];      // cx, cy, r, alpha (بكسل جهاز، y من الأعلى)
      uniform float uRoll;     // إزاحة الضوء مع سرعة التدحرج
      vec3 shade(vec2 p, float roll){
        float z = sqrt(max(0.0, 1.0 - dot(p,p)));
        vec3 n = vec3(p.x, -p.y, z);
        vec3 light = normalize(vec3(-0.55 + roll, 0.75, 0.65));
        vec3 view = vec3(0.0, 0.0, 1.0);
        vec3 hv = normalize(light + view);
        float diff = max(dot(n, light), 0.0);
        float spec = pow(max(dot(n, hv), 0.0), 110.0);
        float specSoft = pow(max(dot(n, hv), 0.0), 18.0);
        float fres = pow(1.0 - z, 3.0);
        vec3 refl = reflect(-view, n);
        float env = smoothstep(-0.9, 0.9, refl.y);
        vec3 col = vec3(0.012, 0.012, 0.016);            // بلور أسود
        col += vec3(0.10, 0.11, 0.13) * diff * diff;     // انتشار
        col += vec3(0.35, 0.38, 0.44) * env * (0.25 + 0.75 * fres); // انعكاس بيئة
        col += vec3(0.9) * specSoft * 0.18;              // توهج واسع
        col += vec3(1.0) * spec * 1.4;                   // لمعة مرآوية حادة
        col += vec3(0.55, 0.62, 0.75) * fres * 0.55;     // حافة فرينل
        float bounce = max(dot(n, normalize(vec3(0.2,-1.0,0.35))), 0.0);
        col += vec3(0.05,0.055,0.07) * bounce * bounce;  // إضاءة ارتدادية سفلية
        return col;
      }
      void main(){
        vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
        vec4 outCol = vec4(0.0);
        // ظلال التماس أولاً
        for (int i = 0; i < 4; i++) {
          vec4 s = uS[i];
          if (s.z <= 0.0) continue;
          vec2 d = (frag - vec2(s.x, s.y + s.z * 0.92)) / vec2(s.z * 0.85, s.z * 0.20);
          float sh = smoothstep(1.0, 0.0, dot(d,d)) * 0.45 * s.w;
          outCol = mix(outCol, vec4(0.0,0.0,0.0,1.0), sh);
        }
        // الكرات من الأبعد للأقرب (مرتبة في JS)
        for (int i = 0; i < 4; i++) {
          vec4 s = uS[i];
          if (s.z <= 0.0) continue;
          vec2 p = (frag - s.xy) / s.z;
          float d2 = dot(p,p);
          if (d2 > 1.0) continue;
          float aa = smoothstep(1.0, 0.985, sqrt(d2));
          vec3 col = shade(p, uRoll);
          outCol = mix(outCol, vec4(col, 1.0), aa * s.w);
        }
        gl_FragColor = outCol;
      }`;
    let drawImpl = null;
    function init() {
      function shader(type, src) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
      }
      const vsh = shader(gl.VERTEX_SHADER, vs);
      const fsh = shader(gl.FRAGMENT_SHADER, fs);
      if (!vsh || !fsh) return false;
      const prog = gl.createProgram();
      gl.attachShader(prog, vsh);
      gl.attachShader(prog, fsh);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const uRes = gl.getUniformLocation(prog, 'uRes');
      const uS = gl.getUniformLocation(prog, 'uS');
      const uRoll = gl.getUniformLocation(prog, 'uRoll');
      drawImpl = (states, roll) => {
        const w = ui.carousel.clientWidth, h = ui.carousel.clientHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const W = Math.round(w * dpr), H = Math.round(h * dpr);
        if (canvas.width !== W || canvas.height !== H) {
          canvas.width = W; canvas.height = H;
          gl.viewport(0, 0, W, H);
        }
        const data = new Float32Array(16);
        states.forEach((s, i) => {
          data[i*4]   = (w / 2 + s.tx) * dpr;
          data[i*4+1] = (h / 2) * dpr;
          data[i*4+2] = 52 * s.sc * dpr;
          data[i*4+3] = s.op;
        });
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uRes, W, H);
        gl.uniform4fv(uS, data);
        gl.uniform1f(uRoll, roll);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      return true;
    }
    if (!init()) return null;
    // فقدان سياق GPU (ضغط ذاكرة/تبديل تطبيق): عودة فورية لدوائر CSS
    // بدل كرات مختفية، ثم إعادة بناء الإضاءة عند استعادة السياق.
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      drawImpl = null;
      canvas.style.display = 'none';
      ui.carousel.classList.remove('crystal');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (!init()) return;
      canvas.style.display = '';
      ui.carousel.classList.add('crystal');
      renderSizes();
    });
    ui.carousel.prepend(canvas);
    ui.carousel.classList.add('crystal');
    return {
      draw(states, roll) { if (drawImpl) drawImpl(states, roll); },
    };
  })();

  function renderSizes() {
    const spacing = window.innerWidth <= 640 ? 100 : 130;
    const far = window.innerWidth <= 640 ? 65 : 80;
    const states = [];
    sizeItems.forEach((el, i) => {
      const rel = wrapRel(i - pos);
      const a = Math.abs(rel);
      const tx = Math.sign(rel) * (spacing * Math.min(a, 1) + far * Math.max(a - 1, 0));
      const sc = curve(a, 1, 0.59, 0.325);
      let op = curve(a, 1, 0.45, 0.2);
      if (a > 1.8) op *= (2 - a) / 0.2; // إخفاء قفزة الالتفاف عند الطرف
      el.style.transform = `translateX(${tx.toFixed(1)}px) scale(${sc.toFixed(3)}) translateZ(0)`;
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(20 - Math.round(a * 3));
      el.classList.toggle('pos-0', a < 0.5);
      states.push({ tx, sc, op, a });
    });
    if (crystal) crystal.draw(states.sort((x, y) => y.a - x.a), clamp(posV * 0.06, -0.35, 0.35));
    const nearest = wrapToArrayIndex(Math.round(pos), SIZES.length);
    syncSizeAria(nearest);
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
  function renderSizeCarousel() {
    // إعادة رسم فقط (تغيّر حجم الشاشة): لا قفز للموضع ولا إلغاء لحركة جارية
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
    // لوحة المفاتيح: الأسهم تنقل الاختيار بصرياً (يمين = المقاس الظاهر يميناً)
    // وتنقل التركيز معه كما في مجموعة راديو، وEnter/مسافة يثبّتان المركَّز.
    ui.carousel.addEventListener('keydown', e => {
      const focused = Number(document.activeElement?.dataset?.sizeIndex);
      const from = Number.isInteger(focused) ? focused : state.size;
      let target = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') target = from + 1;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') target = from - 1;
      else if (e.key === 'Home') target = 0;
      else if (e.key === 'End') target = SIZES.length - 1;
      else if (e.key === 'Enter' || e.key === ' ') target = from;
      if (target === null) return;
      e.preventDefault();
      const index = wrapToArrayIndex(target, SIZES.length);
      goToSize(index);
      sizeItems[index].focus();
    });
  }
  renderSizes();


  return { showSlide, goToSize, renderSizeCarousel };
}
