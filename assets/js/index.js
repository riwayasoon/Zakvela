    const items = document.querySelectorAll('.reveal');
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('show');
      });
    }, { threshold: 0.12 });
    items.forEach(el => io.observe(el));
document.querySelectorAll('.card').forEach(card => {
      card.addEventListener('click', () => {
        const isActive = card.classList.contains('active');
        document.querySelectorAll('.card').forEach(c => c.classList.remove('active'));
        if (!isActive) card.classList.add('active');
      });
    });
    const links = [...document.querySelectorAll('.nav-links a')];
    const sections = ['home', 'about', 'features', 'contact']
      .map(id => document.getElementById(id))
      .filter(Boolean);

    function updateNav() {
      let current = sections[0]?.id || '';
      sections.forEach(sec => {
        if (sec.getBoundingClientRect().top <= window.innerHeight * 0.5) {
          current = sec.id;
        }
      });
      links.forEach(a => {
        a.classList.toggle('active', a.getAttribute('href') === '#' + current);
      });
    }
    window.addEventListener('scroll', updateNav, { passive: true });
    updateNav();

    const hero = document.querySelector('.hero');
    const card = document.querySelector('.hero-card');
    if (hero && card) {
      hero.addEventListener('mousemove', (e) => {
        const rect = hero.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
        const y = ((e.clientY - rect.top) / rect.height - 0.5) * 8;
        card.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      });
      hero.addEventListener('mouseleave', () => {
        card.style.transform = 'translate3d(0,0,0)';
      });
    }

    let _ptLock = false;
    let _ptTimer1 = null, _ptTimer2 = null, _ptTimer3 = null;

    document.querySelectorAll('.order-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        if (_ptLock) return;
        _ptLock = true;

        clearTimeout(_ptTimer1);
        clearTimeout(_ptTimer2);
        clearTimeout(_ptTimer3);

        const scene = document.getElementById('seamTransition');
        document.body.style.overflow = 'hidden';
        scene.classList.add('show');

        _ptTimer1 = setTimeout(() => scene.classList.add('covered'), 60);
        _ptTimer2 = setTimeout(() => scene.classList.add('reveal-content'), 920);
        _ptTimer3 = setTimeout(() => {
          window.location.href = btn.getAttribute('href');
        }, 2150);

        /* فتح القفل تلقائياً إن لم يحدث انتقال خلال مدة أطول من مدة التأثير الكاملة */
        setTimeout(() => {
          _ptLock = false;
          document.body.style.overflow = '';
          scene.classList.remove('show', 'covered', 'reveal-content');
        }, 3600);
      });
    });
    
    (() => {
      const cta = document.querySelector('.nav-cta');
      if (!cta) return;

      const canvas = document.createElement('canvas');
      canvas.className = 'nav-cta-canvas';
      cta.appendChild(canvas);
      const ctx = canvas.getContext('2d');

      let raf = null, t0 = null;
      const DUR = 1400, GRID = 3;

      function resize() {
        canvas.width  = cta.offsetWidth;
        canvas.height = cta.offsetHeight;
      }
      resize();
      window.addEventListener('resize', resize, { passive: true });

      function draw(ts) {
        if (!t0) t0 = ts;
        const p   = Math.min((ts - t0) / DUR, 1);
        const ease = 1 - Math.pow(1 - p, 2.4);
        const w   = canvas.width, h = canvas.height;
        const cx  = w / 2,        cy = h / 2;
        const maxR = Math.hypot(cx, cy) + 4;
        const r   = maxR * ease;
        const a   = (1 - ease) * 0.28;

        ctx.clearRect(0, 0, w, h);

        /* ── شبكة داخل الدائرة ── */
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();

        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth   = 0.55;

        const ox = cx % GRID, oy = cy % GRID;
        for (let x = ox; x < w; x += GRID) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = oy; y < h; y += GRID) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.restore();

        /* ── حلقة الحافة ── */
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${a * 1.6})`;
        ctx.lineWidth   = 0.8;
        ctx.stroke();

        if (p < 1) raf = requestAnimationFrame(draw);
        else ctx.clearRect(0, 0, w, h);
      }

      function start() {
        cancelAnimationFrame(raf);
        t0 = null;
        raf = requestAnimationFrame(draw);
      }

      cta.addEventListener('mouseenter', start);
      cta.addEventListener('click',      start);
      cta.addEventListener('touchstart', start, { passive: true });
    })();
  
