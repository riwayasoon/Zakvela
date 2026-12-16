/* ضغطة مطولة على شريط السعر. تُحمَّل كسولاً عند اقتراب شريط السعر
   من الشاشة (انظر catalog.js) فلا تثقل التحميل الأول. */
export function initPriceLongpress() {
  const ARM_MS     = 1500;
  const TOTAL_MS   = 5000;
  const WHISPER_MS = 2600;
  const FADE_MS    = 520;

  const bands = document.querySelectorAll('.price-band');
  if (!bands.length) return;

  const svgNS = 'http://www.w3.org/2000/svg';

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function setupBand(band) {
    if (band.dataset.lpReady === '1') return;
    band.dataset.lpReady = '1';

    band.style.position = band.style.position || 'relative';
    band.style.overflow = 'hidden';

    const layer = document.createElement('div');
    layer.className = 'price-longpress-layer';
    band.appendChild(layer);

    const canvas = document.createElement('canvas');
    canvas.className = 'price-longpress-canvas';
    layer.appendChild(canvas);

    const orb = document.createElement('div');
    orb.className = 'price-longpress-orb';
    layer.appendChild(orb);

    const svg = document.createElementNS(svgNS, 'svg');
    svg.classList.add('price-longpress-ring');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');

    const ringPath = document.createElementNS(svgNS, 'path');
    ringPath.setAttribute(
      'd',
      'M 12 1 H 88 A 11 11 0 0 1 99 12 V 88 A 11 11 0 0 1 88 99 H 12 A 11 11 0 0 1 1 88 V 12 A 11 11 0 0 1 12 1 Z'
    );
    svg.appendChild(ringPath);
    layer.appendChild(svg);

    const whisper = document.createElement('div');
    whisper.className = 'price-whisper';
    whisper.setAttribute('role', 'status');
    whisper.setAttribute('aria-live', 'polite');
    whisper.textContent = 'وصلتنا رسالتك، سنحاول تقليل السعر قريبًا...';
    document.body.appendChild(whisper);

    const ctx = canvas.getContext('2d');

    let ringLength = 320;
    try {
      ringLength = ringPath.getTotalLength();
    } catch {}

    let activePointerId = null;
    let holdStart = 0;
    let armed = false;
    let active = false;
    let completed = false;
    let destroyed = false;

    let armTimer = 0;
    let finishTimer = 0;
    let whisperTimer = 0;
    let rafId = 0;
    let fadeRaf = 0;
    let whisperToken = 0;

    const particles = [];

    function resizeCanvas() {
      const rect = band.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));

      canvas.width = w;
      canvas.height = h;
      canvas.style.width = rect.width + 'px';
      canvas.style.height = rect.height + 'px';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnParticle(progress) {
      const rect = band.getBoundingClientRect();
      const count = progress > 0.65 ? 2 : 1;

      for (let i = 0; i < count; i++) {
        particles.push({
          x: rect.width * (0.22 + Math.random() * 0.56),
          y: rect.height * (0.18 + Math.random() * 0.6),
          r: 0.8 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 0.32,
          vy: -(0.18 + Math.random() * 0.45),
          life: 0,
          maxLife: 50 + Math.random() * 35,
          alpha: 0.12 + Math.random() * 0.2
        });
      }
    }

    function drawParticles(progress) {
      const rect = band.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);

      if (progress > 0.02 && Math.random() < 0.14 + progress * 0.08) {
        spawnParticle(progress);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life += 1;

        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }

        const inFade = Math.min(1, p.life / 12);
        const outFade = p.life > p.maxLife * 0.72
          ? 1 - (p.life - p.maxLife * 0.72) / (p.maxLife * 0.28)
          : 1;

        const alpha = p.alpha * inFade * outFade * (0.55 + progress * 0.45);

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.fill();
      }
    }

    function updateRing(progress) {
      const dashOffset = ringLength * (1 - progress);
      ringPath.style.strokeDasharray = `${ringLength} ${ringLength}`;
      ringPath.style.strokeDashoffset = `${dashOffset}`;
      ringPath.style.strokeWidth = `${1.55 + progress * 0.75}`;
    }

    function animate() {
      if (!active || destroyed) return;

      const elapsed = performance.now() - holdStart;
      const progress = clamp((elapsed - ARM_MS) / (TOTAL_MS - ARM_MS), 0, 1);

      updateRing(progress);
      orb.style.width  = `${52 + progress * 20}px`;
      orb.style.height = `${52 + progress * 20}px`;

      drawParticles(progress);

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      }
    }

    function positionWhisper() {
      const rect = band.getBoundingClientRect();
      const margin = 12;
      const preferredWidth = Math.min(window.innerWidth - margin * 2, 380);
      whisper.style.width = `${preferredWidth}px`;

      const whisperRect = whisper.getBoundingClientRect();

      let left = rect.left + rect.width / 2;
      left = clamp(
        left,
        margin + whisperRect.width / 2,
        window.innerWidth - margin - whisperRect.width / 2
      );

      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;

      let top;
      let place = 'below';

      if (spaceAbove >= whisperRect.height + 16 && spaceAbove >= spaceBelow) {
        top = rect.top - whisperRect.height - 14;
        place = 'above';
      } else if (spaceBelow >= whisperRect.height + 16) {
        top = rect.bottom + 14;
        place = 'below';
      } else {
        top = clamp(
          (window.innerHeight - whisperRect.height) / 2,
          margin,
          window.innerHeight - margin - whisperRect.height
        );
        place = 'center';
      }

      whisper.dataset.place = place;
      whisper.style.left = `${left}px`;
      whisper.style.top  = `${top}px`;
    }

    function showWhisper() {
      if (destroyed) return;

      const token = ++whisperToken;
      clearTimeout(whisperTimer);
      whisper.classList.remove('show');

      requestAnimationFrame(() => {
        if (destroyed || token !== whisperToken) return;

        positionWhisper();
        whisper.classList.add('show');

        whisperTimer = window.setTimeout(() => {
          if (destroyed || token !== whisperToken) return;
          whisper.classList.remove('show');
        }, WHISPER_MS);
      });
    }

    function clearTimers() {
      clearTimeout(armTimer);
      clearTimeout(finishTimer);
      armTimer = 0;
      finishTimer = 0;
    }

    function resetVisuals() {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(fadeRaf);
      rafId = 0;
      fadeRaf = 0;

      band.classList.remove('lp-armed', 'lp-active');

      ringPath.style.strokeDasharray = `${ringLength} ${ringLength}`;
      ringPath.style.strokeDashoffset = `${ringLength}`;
      ringPath.style.strokeWidth = '1.6';
      ringPath.style.stroke = 'rgba(255,255,255,0)';

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.length = 0;

      orb.style.width = '52px';
      orb.style.height = '52px';
    }

    function fadeOutAndReset() {
      const start = performance.now();
      const initialDash = parseFloat(ringPath.style.strokeDashoffset || `${ringLength}`) || ringLength;

      function step(now) {
        const t = clamp((now - start) / FADE_MS, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);

        ringPath.style.strokeDashoffset = `${initialDash + (ringLength - initialDash) * ease}`;
        ringPath.style.stroke = `rgba(255,255,255,${0.82 * (1 - ease)})`;

        drawParticles(1 - ease);

        if (t < 1) {
          fadeRaf = requestAnimationFrame(step);
        } else {
          resetVisuals();
          active = false;
          armed = false;
          completed = false;
          activePointerId = null;
        }
      }

      fadeRaf = requestAnimationFrame(step);
    }

    function startHold(e) {
      if (destroyed) return;
      if (activePointerId !== null) return;
      if (e.target.closest('button, a, input, textarea, select, [data-no-longpress]')) return;

      e.preventDefault();

      activePointerId = e.pointerId ?? 'mouse';
      holdStart = performance.now();
      armed = false;
      active = false;
      completed = false;
      particles.length = 0;

      resizeCanvas();
      resetVisuals();
      clearTimers();

      if (band.setPointerCapture && e.pointerId !== undefined) {
        try {
          band.setPointerCapture(e.pointerId);
        } catch {}
      }

      armTimer = setTimeout(() => {
        if (activePointerId === null || destroyed) return;

        armed = true;
        active = true;
        band.classList.add('lp-armed', 'lp-active');

        ringPath.style.strokeDasharray = `${ringLength} ${ringLength}`;
        ringPath.style.strokeDashoffset = `${ringLength}`;
        animate();
      }, ARM_MS);

      finishTimer = setTimeout(() => {
        if (destroyed) return;
        if (activePointerId === null) return;
        if (!active) return;

        completed = true;
        clearTimers();
        showWhisper();
        fadeOutAndReset();
      }, TOTAL_MS);
    }

    function endHold(e) {
      if (destroyed) return;

      const id = e?.pointerId ?? 'mouse';
      if (activePointerId !== null && id !== activePointerId) return;
      if (activePointerId === null) return;

      activePointerId = null;
      clearTimers();

      if (!armed) {
        resetVisuals();
        active = false;
        completed = false;
        return;
      }

      if (!completed) {
        fadeOutAndReset();
      }
    }

    function cancelHold(e) {
      endHold(e);
    }

    band.addEventListener('pointerdown', startHold, { passive: false });
    window.addEventListener('pointerup', endHold, { passive: true });
    window.addEventListener('pointercancel', cancelHold, { passive: true });

    window.addEventListener('blur', () => {
      if (activePointerId !== null) {
        activePointerId = null;
        clearTimers();
        fadeOutAndReset();
      }
    }, { passive: true });

    band.addEventListener('contextmenu', e => e.preventDefault());
    band.addEventListener('selectstart', e => e.preventDefault());

    window.addEventListener('resize', () => {
      if (!destroyed) resizeCanvas();
    }, { passive: true });

    resizeCanvas();
    resetVisuals();

    return () => {
      destroyed = true;
      clearTimers();
      clearTimeout(whisperTimer);
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(fadeRaf);
      whisper.remove();
    };
  }

  bands.forEach(setupBand);
}
