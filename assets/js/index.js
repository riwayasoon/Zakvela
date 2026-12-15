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
   /* ── Pull-to-Refresh ── */
(function(){
  var THRESH=75;
  var el=document.getElementById('ptr-wrap');
  var sh=el.querySelector('.ptr-shape');
  var tx=el.querySelector('.ptr-text');
  var sy=0,raw=0,on=false,busy=false,raf=null;

  /* مقاومة ثلاثية المراحل: بطيء → أبطأ → شبه ثابت */
  function resist(y){
    if (y <= 50)  return y * 0.65;
    if (y <= 120) return 50 * 0.65 + (y - 50) * 0.40;
    return 50 * 0.65 + 70 * 0.40 + (y - 120) * 0.20;
}
  function lerp(a,b,t){return a+(b-a)*t;}
  function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v));}

  function morph(p){
    p=clamp(p,0,1.6);
    var w,h,br;
    if(p<0.28){
      var t=p/0.28,s=Math.round(lerp(16,19,t));
      w=s;h=s;br=(s/2)+'px';
    }else if(p<0.66){
      var t=(p-0.28)/0.38;
      w=18;h=Math.round(lerp(19,108,t));br='9px';
    }else{
      var t2=clamp((p-0.66)/0.54,0,1);
      w=18;h=Math.round(lerp(108,158,t2));br='9px';
    }
    sh.style.width=w+'px';
    sh.style.height=h+'px';
    sh.style.borderRadius=br;
  }

  function frame(){
    var vis=resist(raw);
    var p=vis/THRESH;
    morph(p);
    sh.style.opacity=vis>3?'1':'0';
    if(p>=0.30){
      tx.style.opacity='1';
      tx.textContent=vis>=THRESH?'Release to refresh':'Pull down to refresh';
    }else{
      tx.style.opacity='0';
    }
    raf=null;
  }
  document.addEventListener('touchstart',function(e){
    if(busy||window.scrollY>0)return;
    sy=e.touches[0].clientY;on=true;raw=0;
  },{passive:true});

  document.addEventListener('touchmove',function(e){
    if(!on||busy)return;
    raw=Math.max(e.touches[0].clientY-sy-20,0);
    if(raw>0){
      e.preventDefault();
      if(!raf)raf=requestAnimationFrame(frame);
    }
  },{passive:false});

  document.addEventListener('touchend',function(){
    if(!on||busy)return;
    on=false;
    if(raf){cancelAnimationFrame(raf);raf=null;}
    resist(raw)>=THRESH?doRefresh():reset();
    raw=0;
  });

  function reset(){
    sh.style.transition='width .38s cubic-bezier(.22,1,.36,1),height .38s cubic-bezier(.22,1,.36,1),border-radius .35s ease,opacity .22s ease';
    sh.style.width='16px';sh.style.height='16px';sh.style.borderRadius='8px';sh.style.opacity='0';
    tx.style.opacity='0';
    tx.textContent='Pull down to refresh';
    setTimeout(function(){sh.style.transition='';},450);
  }

  function doRefresh(){
    busy=true;
    sh.style.transition='all .28s cubic-bezier(.22,1,.36,1)';
    sh.style.width='24px';sh.style.height='24px';sh.style.borderRadius='12px';sh.style.opacity='1';
    tx.textContent='Refreshing...';
    tx.style.opacity='1';
    el.classList.add('ptr-active');
    setTimeout(function(){location.reload();},1500);
  }
})();
  
