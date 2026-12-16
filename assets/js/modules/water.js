/* محرك ماء زر الإرسال: رسم كانفس + صوت. */
import { zvSound } from './sound.js?v=b232102b';

let submitWaterRAF = null;
const SEND_WATER_DURATION = 14000;
const SEND_WATER_MAX = 96;
/* ── Water Engine ── */
const _waterState = new WeakMap();
const MAX_BUB = 35;
function _initWaterCanvas(btn) {
  const el = btn.querySelector('.submit-btn-water');
  if (!el) return null;

  let canvas = el.querySelector('canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    el.appendChild(canvas);
  }

  const ctx = canvas.getContext('2d');

  const resize = () => {
    const dpr = devicePixelRatio || 1;
    const w   = btn.offsetWidth;
    const h   = btn.offsetHeight;
    canvas.width  = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width  = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const waves = [
    { amp: 4.0, freq: 0.016, speed:  0.55, phase: 0.0  },
    { amp: 2.8, freq: 0.026, speed: -0.85, phase: 2.1  },
    { amp: 1.8, freq: 0.040, speed:  1.25, phase: 4.7  },
    { amp: 1.1, freq: 0.062, speed: -1.70, phase: 1.3  },
    { amp: 0.6, freq: 0.090, speed:  2.10, phase: 3.5  },
  ];

  const bubbles = [];

  const foam = Array.from({ length: 28 }, () => ({
    x:       Math.random(),
    r:       0.8 + Math.random() * 3.2,
    offset:  Math.random() * Math.PI * 2,
    drift:   (Math.random() - 0.5) * 0.002,
    opacity: 0.08 + Math.random() * 0.22,
    pulse:   Math.random() * Math.PI * 2,
    pulseSpeed: 0.02 + Math.random() * 0.03,
  }));

  const shimmers = Array.from({ length: 7 }, () => ({
    x: 0.1 + Math.random() * 0.8,
    y: 0.1 + Math.random() * 0.8,
    w: 0.03 + Math.random() * 0.10,
    h: 0.05 + Math.random() * 0.12,
    angle:         -0.5 + Math.random() * 1.0,
    opacity:       0,
    targetOpacity: 0.08 + Math.random() * 0.14,
    fadeSpeed:     0.004 + Math.random() * 0.005,
    life:          Math.random() * 200,
    maxLife:       100 + Math.random() * 160,
  }));

  /* ── Particles: نقاط ضوء عائمة ── */
  const particles = Array.from({ length: 12 }, () => ({
    x: Math.random(),
    y: 0.2 + Math.random() * 0.7,
    r: 0.6 + Math.random() * 1.8,
    vy: -(0.04 + Math.random() * 0.08),
    vx: (Math.random() - 0.5) * 0.012,
    opacity: 0.15 + Math.random() * 0.30,
    life: Math.random() * 120,
    maxLife: 80 + Math.random() * 100,
  }));

  /* ── Caustics: تموجات ضوئية في القاع ── */
  const caustics = Array.from({ length: 6 }, () => ({
    x: Math.random(),
    y: 0.5 + Math.random() * 0.4,
    r: 0.05 + Math.random() * 0.12,
    speed: 0.003 + Math.random() * 0.005,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.04 + Math.random() * 0.08,
  }));

  const state = {
    canvas, ctx, resize,
    waves, bubbles, foam, shimmers, particles, caustics,
    currentFill: 0,
    targetFill:  0,
    t: 0,
    frame: 0,
    raf: null,
    active: false,
    glowPulse: 0,
  };

  _waterState.set(btn, state);
  return state;
}

function _getWaveY(waves, x, baseY, t, boost) {
  let s = 0;
  for (const w of waves) s += Math.sin(x * w.freq + t * w.speed + w.phase) * w.amp;
  return baseY + s * boost;
}

function _spawnBubble(bubbles, w, h, fillY) {
  const rand = Math.random();
  const r = rand < 0.55
    ? 0.8 + Math.random() * 2.0
    : rand < 0.82
      ? 3.0 + Math.random() * 4.5
      : 5.5 + Math.random() * 9.0;

  bubbles.push({
    x:    (0.06 + Math.random() * 0.88) * w,
    y:    fillY + Math.random() * 0.65 * (h - fillY),
    r,
    vy:   -(0.10 + Math.random() * 0.32) * (r < 3 ? 0.65 : 1.3),
    vx:   (Math.random() - 0.5) * 0.22,
    wobble:      Math.random() * Math.PI * 2,
    wobbleSpeed: 0.03 + Math.random() * 0.07,
    opacity:     0.20 + Math.random() * 0.40,
    life:    0,
    maxLife: 70 + Math.random() * 130,
    hue:  180 + Math.random() * 40,
  });
}

function _drawWaterFrame(btn) {
  const s = _waterState.get(btn);
  if (!s || !s.active) return;

  const pw = btn.offsetWidth;
  const ph = btn.offsetHeight;
  const { ctx, waves, bubbles, foam, shimmers, particles, caustics } = s;

  /* Auto-resize */
  const dpr = devicePixelRatio || 1;
  if (s.canvas.width !== pw * dpr || s.canvas.height !== ph * dpr) {
    s.canvas.width  = pw * dpr;
    s.canvas.height = ph * dpr;
    s.canvas.style.width  = pw + 'px';
    s.canvas.style.height = ph + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ── Smooth fill — سريع في البداية، يتباطأ عند الاقتراب ── */
  const gap = s.targetFill - s.currentFill;
  const spd = Math.abs(gap) > 0.08 ? 0.032 : Math.abs(gap) > 0.03 ? 0.018 : 0.009;
  s.currentFill += gap * spd;

  const cf       = s.currentFill;
  const nearFull = cf > 0.80;
  const boost    = nearFull ? 1 + (cf - 0.80) / 0.20 * 2.2 : 1;
  const fillY    = ph * (1 - cf);

  s.glowPulse += 0.04;
  ctx.clearRect(0, 0, pw, ph);

  if (cf < 0.003) {
    s.t += 0.020; s.frame++;
    s.raf = requestAnimationFrame(() => _drawWaterFrame(btn));
    return;
  }

  /* ── Clip rounded ── */
  ctx.save();
  ctx.beginPath();
  const cr = 14;
  ctx.moveTo(cr, 0); ctx.lineTo(pw - cr, 0);
  ctx.quadraticCurveTo(pw, 0, pw, cr);
  ctx.lineTo(pw, ph - cr);
  ctx.quadraticCurveTo(pw, ph, pw - cr, ph);
  ctx.lineTo(cr, ph);
  ctx.quadraticCurveTo(0, ph, 0, ph - cr);
  ctx.lineTo(0, cr);
  ctx.quadraticCurveTo(0, 0, cr, 0);
  ctx.closePath();
  ctx.clip();

  /* ── Body gradient — ألوان أعمق وأجمل ── */
  const bg = ctx.createLinearGradient(0, fillY, 0, ph);
  bg.addColorStop(0.00, `rgba(0,210,255,${0.22 + cf * 0.12})`);
  bg.addColorStop(0.20, `rgba(0,170,245,${0.45 + cf * 0.15})`);
  bg.addColorStop(0.55, `rgba(0,120,220,${0.65 + cf * 0.10})`);
  bg.addColorStop(0.85, `rgba(0,80,190,${0.78 + cf * 0.08})`);
  bg.addColorStop(1.00, `rgba(0,50,160,0.90)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, fillY, pw, ph - fillY);

  /* ── Caustics في القاع ── */
  for (const c of caustics) {
    c.phase += c.speed;
    const cx = c.x * pw;
    const cy = fillY + c.y * (ph - fillY);
    const pulse = 0.7 + 0.3 * Math.sin(c.phase);
    const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, c.r * pw * pulse);
    cg.addColorStop(0, `rgba(120,230,255,${c.opacity * pulse})`);
    cg.addColorStop(0.5, `rgba(80,200,255,${c.opacity * 0.4 * pulse})`);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, c.r * pw * pulse, c.r * pw * 0.4 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  /* ── موجة رئيسية ── */
  ctx.beginPath();
  ctx.moveTo(0, ph);
  for (let x = 0; x <= pw; x += 1.2) {
    ctx.lineTo(x, Math.max(0, _getWaveY(waves, x, fillY, s.t, boost)));
  }
  ctx.lineTo(pw, ph);
  ctx.closePath();
  const wg = ctx.createLinearGradient(0, fillY - 20, 0, fillY + 28);
  wg.addColorStop(0,   'rgba(0,230,255,0.00)');
  wg.addColorStop(0.35,'rgba(60,210,255,0.22)');
  wg.addColorStop(0.7, 'rgba(0,190,255,0.48)');
  wg.addColorStop(1,   'rgba(0,160,240,0.55)');
  ctx.fillStyle = wg;
  ctx.fill();

  /* ── موجة ثانية (عكسية) ── */
  ctx.beginPath();
  ctx.moveTo(0, ph);
  for (let x = 0; x <= pw; x += 1.2) {
    ctx.lineTo(x, Math.max(0, _getWaveY(waves, x, fillY + 4, s.t * 0.68 + 2.0, boost)));
  }
  ctx.lineTo(pw, ph);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0,210,255,0.09)';
  ctx.fill();

  /* ── موجة ثالثة خفية ── */
  ctx.beginPath();
  ctx.moveTo(0, ph);
  for (let x = 0; x <= pw; x += 2) {
    ctx.lineTo(x, Math.max(0, _getWaveY(waves, x, fillY + 8, s.t * 0.45 - 1.0, boost * 0.7)));
  }
  ctx.lineTo(pw, ph);
  ctx.closePath();
  ctx.fillStyle = 'rgba(150,240,255,0.04)';
  ctx.fill();

  /* ── Surface glow متحرك ── */
  const glowY   = fillY - 2 + Math.sin(s.glowPulse) * 2;
  const glowAlpha = 0.12 + 0.06 * Math.sin(s.glowPulse * 0.7);
  const surfaceGlow = ctx.createLinearGradient(0, glowY - 10, 0, glowY + 18);
  surfaceGlow.addColorStop(0, `rgba(180,245,255,${glowAlpha * 0.4})`);
  surfaceGlow.addColorStop(0.4, `rgba(100,230,255,${glowAlpha})`);
  surfaceGlow.addColorStop(1, 'rgba(0,200,255,0.00)');
  ctx.fillStyle = surfaceGlow;
  ctx.fillRect(0, glowY - 10, pw, 28);

  /* ── انعكاس جانبي ── */
  const lg = ctx.createLinearGradient(0, fillY, 18, fillY);
  lg.addColorStop(0, 'rgba(160,235,255,0.22)');
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, fillY, 18, ph - fillY);

  const rg = ctx.createLinearGradient(pw, fillY, pw - 18, fillY);
  rg.addColorStop(0, 'rgba(160,235,255,0.16)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(pw - 18, fillY, 18, ph - fillY);

  /* ── Shimmers ── */
  for (const sh of shimmers) {
    sh.life++;
    if (sh.life < sh.maxLife * 0.3)       sh.opacity = Math.min(sh.opacity + sh.fadeSpeed, sh.targetOpacity);
    else if (sh.life > sh.maxLife * 0.65) sh.opacity = Math.max(sh.opacity - sh.fadeSpeed * 0.8, 0);
    if (sh.life >= sh.maxLife) {
      sh.life = 0;
      sh.x = 0.08 + Math.random() * 0.84;
      sh.y = 0.05 + Math.random() * 0.88;
      sh.targetOpacity = 0.07 + Math.random() * 0.14;
    }
    ctx.save();
    ctx.translate(sh.x * pw, fillY + sh.y * (ph - fillY));
    ctx.rotate(sh.angle + s.t * 0.008);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, sh.w * pw);
    sg.addColorStop(0, `rgba(220,248,255,${sh.opacity})`);
    sg.addColorStop(0.5, `rgba(180,235,255,${sh.opacity * 0.4})`);
    sg.addColorStop(1, 'rgba(180,235,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, sh.w * pw, sh.h * ph * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ── Particles (نقاط ضوئية عائمة) ── */
  for (const p of particles) {
    p.x = (p.x + p.vx + 1) % 1;
    p.y += p.vy;
    p.life++;
    const py = fillY + p.y * (ph - fillY);
    if (py < fillY + 4 || p.life > p.maxLife) {
      p.y = 0.3 + Math.random() * 0.65;
      p.life = 0;
      p.x = Math.random();
      p.vy = -(0.04 + Math.random() * 0.08);
    }
    const fadeIn  = Math.min(1, p.life / 20);
    const fadeOut = p.life > p.maxLife * 0.7 ? 1 - (p.life - p.maxLife * 0.7) / (p.maxLife * 0.3) : 1;
    const alpha   = p.opacity * fadeIn * fadeOut * Math.min(1, cf * 6);
    const pg = ctx.createRadialGradient(p.x * pw, py, 0, p.x * pw, py, p.r * 2.5);
    pg.addColorStop(0, `rgba(255,255,255,${alpha})`);
    pg.addColorStop(1, 'rgba(200,240,255,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(p.x * pw, py, p.r * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  /* ── Bubbles spawn ── */
  const spawnRate = nearFull ? 8 : 16;
  if (s.frame % spawnRate === 0 && cf > 0.05 && bubbles.length < MAX_BUB) {
    _spawnBubble(bubbles, pw, ph, fillY);
    if (nearFull) _spawnBubble(bubbles, pw, ph, fillY);
  }

  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.wobble += b.wobbleSpeed;
    b.x  += b.vx + Math.sin(b.wobble) * 0.22;
    b.y  += b.vy * (1 + cf * 0.4);
    b.life++;

    const sy = _getWaveY(waves, b.x, fillY, s.t, boost);
    if (b.y - b.r < sy || b.y < 0 || b.life > b.maxLife) {
      bubbles.splice(i, 1);
      continue;
    }

    const fadeIn  = Math.min(1, b.life / 14);
    const distSurf = b.y - sy;
    const fadeOut = distSurf < b.r * 5 ? distSurf / (b.r * 5) : 1;
    const alpha   = b.opacity * fadeIn * fadeOut;

    /* ظل الفقاعة */
    ctx.beginPath();
    ctx.arc(b.x + 1.2, b.y + 1.2, b.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0,60,140,${alpha * 0.18})`;
    ctx.fill();

    /* جسم الفقاعة */
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    const bbg = ctx.createRadialGradient(
      b.x - b.r * 0.35, b.y - b.r * 0.35, 0,
      b.x, b.y, b.r
    );
    bbg.addColorStop(0,   `rgba(255,255,255,${alpha * 0.75})`);
    bbg.addColorStop(0.4, `rgba(190,238,255,${alpha * 0.28})`);
    bbg.addColorStop(0.8, `rgba(100,190,255,${alpha * 0.12})`);
    bbg.addColorStop(1,   `rgba(60,140,220,${alpha * 0.06})`);
    ctx.fillStyle = bbg;
    ctx.fill();

    /* حافة الفقاعة */
    ctx.strokeStyle = `rgba(200,240,255,${alpha * 0.50})`;
    ctx.lineWidth   = 0.7;
    ctx.stroke();

    /* بريق داخلي */
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.30, b.y - b.r * 0.30, b.r * 0.20, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${alpha * 0.85})`;
    ctx.fill();

    /* بريق ثانوي صغير */
    ctx.beginPath();
    ctx.arc(b.x + b.r * 0.22, b.y - b.r * 0.18, b.r * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${alpha * 0.5})`;
    ctx.fill();
  }

  /* ── Foam متنفس ── */
  for (const f of foam) {
    f.x = (f.x + f.drift + 1) % 1;
    f.pulse += f.pulseSpeed;
    const fx    = f.x * pw;
    const fy    = _getWaveY(waves, fx, fillY, s.t + f.offset, boost);
    const pulsR = f.r * (0.88 + 0.12 * Math.sin(f.pulse));
    const alpha = f.opacity * Math.min(1, cf * 6) * (nearFull ? 1.5 : 1);
    ctx.beginPath();
    ctx.arc(fx, fy, pulsR, 0, Math.PI * 2);
    const fg = ctx.createRadialGradient(fx - pulsR * 0.3, fy - pulsR * 0.3, 0, fx, fy, pulsR);
    fg.addColorStop(0, `rgba(255,255,255,${alpha})`);
    fg.addColorStop(1, `rgba(200,240,255,${alpha * 0.2})`);
    ctx.fillStyle = fg;
    ctx.fill();
  }

  /* ── Near-full: تعزيز الأمواج ── */
  waves[0].amp = nearFull ? 5.0 : 4.0;
  waves[1].amp = nearFull ? 3.6 : 2.8;
  waves[4].amp = nearFull ? 1.2 : 0.6;

  ctx.restore();
  s.t += 0.020;
  s.frame++;
  s.raf = requestAnimationFrame(() => _drawWaterFrame(btn));
}

export function startSubmitWater(btn) {
  if (!btn) return;
  cancelAnimationFrame(submitWaterRAF);

  let s = _waterState.get(btn);
  if (!s) s = _initWaterCanvas(btn);
  if (!s) return;

  s.active      = true;
  s.currentFill = 0;
  s.targetFill  = 0;
  zvSound.startWaterLoop();

  const start = performance.now();

  const tick = (now) => {
    const t = Math.min((now - start) / SEND_WATER_DURATION, 1);

    /* ── منحنى ذكي: سريع جداً في البداية، يتباطأ عند الاقتراب ── */
    let eased;
    if (t < 0.15) {
      /* انطلاق سريع جداً */
      eased = t * 4.5;
    } else if (t < 0.60) {
      /* صعود خطي ثابت */
      eased = 0.675 + (t - 0.15) * 1.30;
    } else if (t < 0.85) {
      /* تباطؤ تدريجي */
      eased = 0.675 + 0.45 * 1.30 + (t - 0.60) * 0.52;
    } else {
      /* اقتراب بطيء من النهاية */
      eased = 0.675 + 0.45 * 1.30 + 0.25 * 0.52 + (t - 0.85) * 0.18;
    }

    s.targetFill = Math.min(SEND_WATER_MAX / 100, Math.max(0.10, eased));

    if (t < 1 && btn.classList.contains('sending')) {
      submitWaterRAF = requestAnimationFrame(tick);
    } else {
      submitWaterRAF = null;
    }
  };

  if (!s.raf) _drawWaterFrame(btn);
  submitWaterRAF = requestAnimationFrame(tick);
}

export function stopSubmitWater(btn) {
  cancelAnimationFrame(submitWaterRAF);
  submitWaterRAF = null;
  zvSound.stopWaterLoop();

  const s = _waterState.get(btn);
  if (s) {
    s.active      = false;
    s.targetFill  = 0;
    s.currentFill = 0;
    cancelAnimationFrame(s.raf);
    s.raf = null;
    if (s.canvas) {
      s.ctx.clearRect(0, 0, s.canvas.width, s.canvas.height);
    }
  }
  if (!btn) return;
  btn.classList.remove('sending');
}
