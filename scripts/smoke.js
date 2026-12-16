'use strict';
// اختبار دخان: تحميل كل صفحة في jsdom وتشغيل سكربتاتها، والفشل عند أي خطأ JS.
// ملاحظة: jsdom بلا Canvas، لذا يُستثنى خطأ getContext المعروف في الاستوديو.
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.join(__dirname, '..');
const pages = ['index.html', 'catalog.html', 'spin.html', 'Terms.html', 'Policy.html'];

(async () => {
  let failed = false;
  for (const page of pages) {
    const errors = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', e => errors.push(e.detail?.message || e.message));
    const dom = await JSDOM.fromFile(path.join(root, page), {
      resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(w) {
        w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
        w.scrollTo = () => {};
        w.matchMedia = q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
      },
    });
    await new Promise(r => setTimeout(r, 2000));
    const real = errors.filter(e => !/Could not load|Not implemented|setTransform/.test(e));
    console.log(page, real.length ? `ERRORS ${JSON.stringify(real)}` : 'ok');
    if (real.length) failed = true;
    dom.window.close();
  }
  process.exit(failed ? 1 : 0);
})();
