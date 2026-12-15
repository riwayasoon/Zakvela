/* Pull-to-Refresh مشترك بين index وcatalog.
   حركة بفيزياء نابض (Spring Physics) مع استيفاء إطارات (Frame Interpolation):
   - حلقة requestAnimationFrame واحدة تولّد الإطارات البينية بين عيّنات اللمس،
     فلا ترتبط النعومة بمعدل أحداث اللمس ولا بسرعة السحب.
   - تكامل بزمن ثابت (Fixed Timestep 1/240s) مع تراكم الزمن الحقيقي:
     نفس الفيزياء على شاشات 60Hz و120Hz، وثبات زمن إطارات بلا تقطيع (Jank-free Frame Pacing).
   - الرسم بتحويلات GPU فقط (transform/opacity) وSVG بـ non-scaling-stroke،
     بلا أي تغيير width/height يسبب إعادة تخطيط (Layout) أثناء الحركة.
   - عند الإفلات تستمر الحركة بزخم الإصبع (Momentum) ثم يستقر النابض. */
(function () {
  var THRESH = 75;
  var el = document.getElementById('ptr-wrap');
  if (!el) return;
  var sh = el.querySelector('.ptr-shape');
  var rect = el.querySelector('.ptr-rect');
  var tx = el.querySelector('.ptr-text');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── حالة النابض ── */
  var x = 0;          // الموضع المرئي الحالي (px بعد المقاومة)
  var v = 0;          // سرعة النابض (px/s)
  var target = 0;     // هدف النابض
  var dragging = false;
  var busy = false;
  var raf = null;
  var lastT = 0;
  var acc = 0;
  var STEP = 1 / 240; // خطوة فيزياء ثابتة

  /* صلابة/تخميد: شبه حرج (ζ≈0.92) — سريع بلا اهتزاز زائد */
  var K = 210;
  var C = 2 * Math.sqrt(K) * 0.92;

  var sy = 0, raw = 0, touchId = null;
  var fingerV = 0, lastY = 0, lastMoveT = 0;
  var textState = '';

  function resist(y) {
    if (y <= 50) return y * 0.65;
    if (y <= 120) return 50 * 0.65 + (y - 50) * 0.40;
    return 50 * 0.65 + 70 * 0.40 + (y - 120) * 0.20;
  }
  function clamp(vv, lo, hi) { return Math.max(lo, Math.min(hi, vv)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* نفس منحنى التحوّل الشكلي السابق، لكن على SVG rect بدل width/height.
     يعيد الارتفاع الحالي لوضع النص تحته بتحويل GPU. */
  function morph(vis) {
    var p = clamp(vis / THRESH, 0, 1.6);
    var w, h, rx;
    if (p < 0.28) { var t = p / 0.28, s = lerp(16, 19, t); w = s; h = s; rx = s / 2; }
    else if (p < 0.66) { var t2 = (p - 0.28) / 0.38; w = 18; h = lerp(19, 108, t2); rx = 9; }
    else { var t3 = clamp((p - 0.66) / 0.54, 0, 1); w = 18; h = lerp(108, 158, t3); rx = 9; }
    rect.setAttribute('width', w.toFixed(2));
    rect.setAttribute('height', h.toFixed(2));
    rect.setAttribute('x', ((20 - w) / 2).toFixed(2));
    rect.setAttribute('rx', rx.toFixed(2));
    return h;
  }

  function render() {
    var h = morph(Math.max(x, 0));
    sh.style.opacity = x > 3 ? '1' : '0';
    tx.style.transform = 'translate(-50%,' + (h + 10).toFixed(1) + 'px)';
    var state = x >= THRESH ? 'release' : (x / THRESH >= 0.30 ? 'pull' : '');
    if (state !== textState) {
      textState = state;
      tx.style.opacity = state ? '1' : '0';
      if (state) tx.textContent = state === 'release' ? 'Release to refresh' : 'Pull down to refresh';
    }
  }

  function stepPhysics(dt) {
    /* Semi-implicit Euler: مستقر حتى مع تغيّر سرعة السحب المفاجئ */
    var a = K * (target - x) - C * v;
    v += a * dt;
    x += v * dt;
    if (x < 0 && !dragging) { x = 0; v = Math.max(v, 0); }
  }

  function loop(now) {
    raf = null;
    var dt = Math.min((now - lastT) / 1000, 0.05); /* سقف يمنع قفزة بعد تجميد إطار */
    lastT = now;
    acc += dt;
    while (acc >= STEP) { stepPhysics(STEP); acc -= STEP; }
    render();
    var settled = !dragging && Math.abs(target - x) < 0.1 && Math.abs(v) < 4;
    if (settled) {
      x = target; v = 0; render();
      if (!busy) tx.textContent = 'Pull down to refresh';
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function kick() {
    if (raf || busy) return;
    lastT = performance.now();
    acc = 0;
    raf = requestAnimationFrame(loop);
  }

  function doRefresh() {
    busy = true;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    el.classList.add('ptr-active');
    tx.textContent = 'Refreshing...';
    tx.style.opacity = '1';
    sh.style.opacity = '1';
    /* انكماش ناعم لدائرة 24px بنفس منحنى التخفيف السابق */
    var fromW = parseFloat(rect.getAttribute('width')) || 18;
    var fromH = parseFloat(rect.getAttribute('height')) || 18;
    var start = performance.now();
    (function shrink(now) {
      var t = clamp((now - start) / 280, 0, 1);
      var e = 1 - Math.pow(1 - t, 3);
      var w = lerp(fromW, 24, e), h = lerp(fromH, 24, e);
      rect.setAttribute('width', w.toFixed(2));
      rect.setAttribute('height', h.toFixed(2));
      rect.setAttribute('x', ((20 - w) / 2).toFixed(2));
      rect.setAttribute('rx', (Math.min(w, h) / 2).toFixed(2));
      tx.style.transform = 'translate(-50%,' + (h + 10).toFixed(1) + 'px)';
      if (t < 1) requestAnimationFrame(shrink);
    })(start);
    setTimeout(function () { location.reload(); }, 1500);
  }

  document.addEventListener('touchstart', function (e) {
    if (busy || dragging || window.scrollY > 0) return;
    touchId = e.changedTouches[0].identifier;
    sy = lastY = e.changedTouches[0].clientY;
    lastMoveT = performance.now();
    fingerV = 0;
    raw = 0;
    dragging = true;
  }, { passive: true });

  document.addEventListener('touchmove', function (e) {
    if (!dragging || busy) return;
    var t = null;
    for (var i = 0; i < e.changedTouches.length; i++)
      if (e.changedTouches[i].identifier === touchId) t = e.changedTouches[i];
    if (!t) return;
    /* إن تمرّرت الصفحة بعيداً عن الأعلى أثناء اللمسة نفسها، ألغِ السحب
       حتى لا يقفز الشكل أو يحبس التمرير عند العودة */
    if (window.scrollY > 0) { end(true); return; }
    var y = t.clientY;
    var now = performance.now();
    var dt = (now - lastMoveT) / 1000;
    if (dt > 0) {
      /* سرعة الإصبع بمتوسط متحرك أسي — تُستعمل للزخم عند الإفلات */
      fingerV = fingerV * 0.7 + ((y - lastY) / dt) * 0.3;
      lastY = y; lastMoveT = now;
    }
    raw = Math.max(y - sy - 20, 0);
    if (raw > 0) e.preventDefault();
    target = resist(raw);
    if (reduced) { x = target; v = 0; render(); return; }
    kick();
  }, { passive: false });

  function end(cancelled) {
    if (!dragging || busy) return;
    dragging = false;
    touchId = null;
    /* سرعة قديمة بعد تثبيت الإصبع لا تُحسب زخماً ولا خاطفة */
    if (performance.now() - lastMoveT > 80) fingerV = 0;
    var flick = fingerV > 900 && x > THRESH * 0.7;
    if (!cancelled && (x >= THRESH || flick)) { doRefresh(); return; }
    target = 0;
    /* الزخم: يكمل الشكل حركته بسرعة الإصبع ثم يشدّه النابض للصفر */
    v = reduced ? 0 : clamp(fingerV * 0.35, -600, 600);
    if (reduced) { x = 0; render(); return; }
    kick();
  }
  function endEvent(cancelled) {
    return function (e) {
      for (var i = 0; i < e.changedTouches.length; i++)
        if (e.changedTouches[i].identifier === touchId) { end(cancelled); return; }
    };
  }
  document.addEventListener('touchend', endEvent(false), { passive: true });
  document.addEventListener('touchcancel', endEvent(true), { passive: true });
})();
