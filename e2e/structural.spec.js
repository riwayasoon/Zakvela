'use strict';
/* اختبارات المسار الهيكلي: index تفاعلياً، CSP بلا أنماط مضمّنة مع
   إظهار/إخفاء فعلي، تحميل الاستوديو كسولاً، spin بلوحة المفاتيح،
   رؤوس/SEO، وفحوص وصول يدوية (axe غير متاح بلا اعتماد إضافي؛ هذه
   الفحوص تغطي ما كان سيغطيه هنا: h1/alt/labels/تركيز/تباين/تكبير). */
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

test('index is interactive: CTA reaches catalog, anchors and reveal work', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.nav-cta')).toHaveAttribute('href', 'catalog.html');
  await page.locator('a[href="#about"]').first().click();
  await expect(page).toHaveURL(/#about$/);
  await page.locator('.nav-cta').click();
  await expect(page).toHaveURL(/catalog\.html$/);
  await expect(page.locator('#priceAmount')).toHaveText('2.400');
});

test('no inline styles and CSP has no unsafe-inline on any page', async ({ page }) => {
  for (const path of ['/index.html', '/catalog.html', '/spin.html', '/Terms.html', '/Policy.html']) {
    await page.goto(path);
    const audit = await page.evaluate(() => ({
      inline: document.querySelectorAll('[style]').length,
      csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '',
    }));
    // style= في HTML ممنوع؛ ما يضعه JS عبر CSSOM بعد التحميل مشروع،
    // لذا نفحص مصدر الصفحة الخام للأنماط المضمّنة
    const raw = await (await page.request.get(path)).text();
    expect(raw.includes(' style="'), path).toBe(false);
    expect(audit.csp.includes("'unsafe-inline'"), path).toBe(false);
    expect(audit.csp).toContain("style-src 'self'");
  }
});

test('show/hide toggles still work without inline styles', async ({ page }) => {
  await page.goto('/catalog.html');
  // مخفية ابتدائياً بأصناف لا أنماط مضمّنة
  await expect(page.locator('#multiPickerWrap')).toBeHidden();
  await expect(page.locator('#tdzDesignToggleWrap')).toBeHidden();
  await expect(page.locator('#tdzStatus')).toBeHidden();
  await expect(page.locator('#priceDesignLine')).toBeHidden();
  await expect(page.locator('#priceTotalLine')).toBeVisible();
  // إظهار القطع الإضافية بالكمية
  await page.locator('.qty-btn', { hasText: '+' }).click();
  await expect(page.locator('#multiPickerWrap')).toBeVisible();
  await page.locator('.qty-btn', { hasText: '−' }).click();
  await expect(page.locator('#multiPickerWrap')).toBeHidden();
  // إظهار سطر رسم التصميم وحالة الحفظ من الاستوديو
  await page.fill('#tdzTextInput', 'ZAKVELA');
  await expect(page.locator('#priceDesignLine')).toBeVisible({ timeout: 10_000 });
  await page.evaluate(() => document.getElementById('tdzSaveBtn').click());
  await expect(page.locator('#tdzStatus')).toBeVisible({ timeout: 10_000 });
});

test('studio loads lazily, then color switch uses srcset 640', async ({ page }) => {
  const requested = [];
  page.on('request', req => requested.push(req.url()));
  await page.goto('/catalog.html');
  await page.waitForTimeout(800);
  expect(requested.some(u => u.includes('catalog-studio.js')),
    'studio must not load with first paint').toBe(false);
  await page.locator('.tdz-section').scrollIntoViewIfNeeded();
  await page.waitForFunction(
    () => performance.getEntriesByType('resource').some(r => r.name.includes('catalog-studio.js')),
    null, { timeout: 10_000 });
  await page.locator('#tdzColorBlack').click();
  await page.waitForFunction(
    () => document.getElementById('tdzShirtImg').currentSrc.includes('black-studio'),
    null, { timeout: 10_000 });
  const img = await page.evaluate(() => {
    const el = document.getElementById('tdzShirtImg');
    return { srcset: el.srcset, currentSrc: el.currentSrc };
  });
  expect(img.srcset).toContain('black-studio-640.webp 640w');
  expect(img.currentSrc).toContain('black-studio');
});

test('order submits without ever scrolling to the studio (ensureStudio)', async ({ page }) => {
  const payloads = [];
  await page.route('https://botzakvela.zakvela.workers.dev/**', async route => {
    const url = route.request().url();
    if (url.includes('/order/status/')) {
      return route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, status: 'success', pricing: { grandTotal: 2850 } }) });
    }
    payloads.push(JSON.parse(route.request().postData() || '{}'));
    return route.fulfill({ status: 202, contentType: 'application/json',
      body: JSON.stringify({ success: false, status: 'processing', error: 'ORDER_PROCESSING' }) });
  });
  await page.goto('/catalog.html');
  // تعبئة واختيار وإرسال عبر DOM بلا أي تمرير لقسم الاستوديو
  await page.evaluate(() => {
    document.getElementById('fName').value = 'Test User';
    document.getElementById('fPhone').value = '0550123456';
    document.getElementById('wilayaTrigger').click();
  });
  await page.evaluate(() => {
    [...document.querySelectorAll('.lux-sheet-item')]
      .find(el => el.textContent.includes('16 - الجزائر')).click();
  });
  await page.evaluate(() => document.querySelector('.home-col').click());
  await page.evaluate(() => document.getElementById('regionTrigger').click());
  await page.evaluate(() => document.querySelector('.lux-sheet-item').click());
  await page.evaluate(() => document.querySelector('.submit-btn').click());
  await expect(page.locator('#successMsg')).toHaveClass(/show/, { timeout: 15_000 });
  expect(payloads).toHaveLength(1);
  expect(payloads[0].designSurcharge).toBe(0);
});

test('spin controls are keyboard operable with ARIA state', async ({ page }) => {
  await page.goto('/spin.html');
  await expect(page.locator('h1')).toHaveCount(1);
  const black = page.locator('[data-action="color-black"]');
  await black.focus();
  await page.keyboard.press('Enter');
  await expect(black).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#infoColor')).toHaveText('أسود');
  const scrub = page.locator('#scrubWrap');
  await scrub.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(scrub).toHaveAttribute('aria-valuenow', '5');
  await page.keyboard.press('Home');
  await expect(scrub).toHaveAttribute('aria-valuenow', '0');
  const zoomIn = page.locator('[data-action="zoom-in"]');
  await zoomIn.focus();
  await page.keyboard.press(' ');
  await expect(page.locator('#zoomPct')).toHaveText('125%');
});

test('heads carry canonical, theme-color, twitter card and png og:image', async ({ page }) => {
  const pages = {
    '/index.html': 'https://zakvela.shopping/',
    '/catalog.html': 'https://zakvela.shopping/catalog.html',
    '/spin.html': 'https://zakvela.shopping/spin.html',
    '/Terms.html': 'https://zakvela.shopping/Terms.html',
    '/Policy.html': 'https://zakvela.shopping/Policy.html',
  };
  for (const [path, canonical] of Object.entries(pages)) {
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#050505');
    await expect(page.locator('meta[name="twitter:card"]')).toHaveCount(1);
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og.endsWith('.png'), path).toBe(true);
    await expect(page.locator('link[rel="icon"]')).toHaveCount(1);
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewport).not.toContain('user-scalable=no');
  }
  const sitemap = await (await page.request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('https://zakvela.shopping/catalog.html');
  expect(sitemap).not.toContain('zakvela.shopping/spin.html');
  const robots = await (await page.request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://zakvela.shopping/sitemap.xml');
});

test('manual accessibility checks: alt, labels, focus outline, label contrast', async ({ page }) => {
  await page.goto('/catalog.html');
  const audit = await page.evaluate(() => {
    const imgsNoAlt = [...document.querySelectorAll('img')]
      .filter(img => !img.hasAttribute('alt')).length;
    const positiveTabindex = [...document.querySelectorAll('[tabindex]')]
      .filter(el => Number(el.getAttribute('tabindex')) > 0).length;
    const unnamedButtons = [...document.querySelectorAll('button')]
      .filter(b => !(b.textContent.trim() || b.getAttribute('aria-label'))).length;
    // تباين تسمية حقل الاستوديو على خلفية الصفحة الداكنة
    const label = document.querySelector('.tdz-field label');
    const color = getComputedStyle(label).color;
    const m = color.match(/rgba?\(([^)]+)\)/)[1].split(',').map(Number);
    const alpha = m.length > 3 ? m[3] : 1;
    const lum = c => {
      const v = (c * alpha + 5 * (1 - alpha)) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    const L = 0.2126 * lum(m[0]) + 0.7152 * lum(m[1]) + 0.0722 * lum(m[2]);
    const contrast = (L + 0.05) / 0.05;
    return {
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      h1: document.querySelectorAll('h1').length,
      imgsNoAlt, positiveTabindex, unnamedButtons, contrast,
    };
  });
  expect(audit.lang).toBe('ar');
  expect(audit.dir).toBe('rtl');
  expect(audit.h1).toBe(1);
  expect(audit.imgsNoAlt).toBe(0);
  expect(audit.positiveTabindex).toBe(0);
  expect(audit.unnamedButtons).toBe(0);
  expect(audit.contrast).toBeGreaterThanOrEqual(4.5);
  // إطار تركيز مرئي عند التنقل بلوحة المفاتيح
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return { tag: el.tagName, width: cs.outlineWidth, style: cs.outlineStyle };
  });
  expect(outline.style).not.toBe('none');
  expect(parseFloat(outline.width)).toBeGreaterThan(0);
});
