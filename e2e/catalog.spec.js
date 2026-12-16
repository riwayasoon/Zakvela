'use strict';
// اختبارات توصيف: تثبّت سلوك الكتالوج الحالي قبل تفكيك الوحدات.
// شبكة الطلبات محاكاة بالكامل — لا يصل أي طلب إلى الخادم الحقيقي.
const { test, expect } = require('@playwright/test');

async function mockOrderApi(page, { orderStatus = 202, statusBody = { success: true, status: 'success' } } = {}) {
  const payloads = [];
  await page.route('https://botzakvela.zakvela.workers.dev/**', async route => {
    const url = route.request().url();
    if (url.includes('/order/status/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(statusBody) });
    }
    payloads.push(JSON.parse(route.request().postData() || '{}'));
    return route.fulfill({
      status: orderStatus, contentType: 'application/json',
      body: JSON.stringify(orderStatus < 300
        ? { success: false, status: 'processing', error: 'ORDER_PROCESSING' }
        : { success: false, status: 'failed', error: 'SERVER_ERROR' }),
    });
  });
  return payloads;
}

async function selectWilayaAndRegion(page) {
  await page.click('#wilayaTrigger');
  await expect(page.locator('.lux-sheet-item')).toHaveCount(58);
  await page.locator('.lux-sheet-item', { hasText: '16 - الجزائر' }).first().click();
  await expect(page.locator('#wilayaTriggerText')).toHaveText('16 - الجزائر');
  await page.locator('.home-col').click(); // المنطقة متاحة في وضع التوصيل للمنزل
  await page.evaluate(() => document.getElementById('regionTrigger').click());
  await page.locator('.lux-sheet-item').first().click();
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => { throw err; });
});

test('catalog loads with base price and defaults', async ({ page }) => {
  await page.goto('/catalog.html');
  await expect(page.locator('#priceAmount')).toHaveText('2.400');
  await expect(page.locator('#sumColor')).toHaveText('أبيض');
  await expect(page.locator('#sumSize')).toHaveText('M');
  await expect(page.locator('#qtyNum')).toHaveText('1');
});

test('wilaya selection shows delivery prices', async ({ page }) => {
  await page.goto('/catalog.html');
  await selectWilayaAndRegion(page);
  await expect(page.locator('#deliveryAmountHome')).toHaveText('450');
  await expect(page.locator('#deliveryAmountDesk')).toHaveText('—');
});

test('quantity change updates quantity display', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.locator('.qty-btn', { hasText: '+' }).click();
  await expect(page.locator('#qtyNum')).toHaveText('2');
});

test('successful order submits expected payload and shows success', async ({ page }) => {
  const payloads = await mockOrderApi(page);
  await page.goto('/catalog.html');
  await page.fill('#fName', 'Test User');
  await page.fill('#fPhone', '0550123456');
  await selectWilayaAndRegion(page);
  await page.click('.submit-btn');
  await expect(page.locator('#successMsg')).toHaveClass(/show/, { timeout: 15_000 });
  expect(payloads).toHaveLength(1);
  expect(payloads[0].name).toBe('Test User');
  expect(payloads[0].phone).toBe('0550123456');
  expect(payloads[0].city).toContain('16 - الجزائر');
  expect(payloads[0].orderId).toBeTruthy();
});

test('failed order shows failure toast and keeps form', async ({ page }) => {
  await mockOrderApi(page, { orderStatus: 500, statusBody: { success: false, status: 'failed', error: 'SERVER_ERROR' } });
  await page.goto('/catalog.html');
  await page.fill('#fName', 'Test User');
  await page.fill('#fPhone', '0550123456');
  await selectWilayaAndRegion(page);
  await page.click('.submit-btn');
  await expect(page.locator('#luxToast')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#successMsg')).not.toHaveClass(/show/);
});

test('studio text save produces design image', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.fill('#tdzTextInput', 'ZAKVELA');
  await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('tdzSaveBtn').click());
  await page.waitForFunction(() => document.getElementById('fTextDesignImage').value.startsWith('data:image/'), null, { timeout: 10_000 });
});

test('visual baseline: catalog top', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.waitForTimeout(1200);
  await expect(page).toHaveScreenshot('catalog-top.png', { maxDiffPixelRatio: 0.02, animations: 'disabled' });
});

test('slider swipe changes color', async ({ page }) => {
  await page.goto('/catalog.html');
  const box = await page.locator('#sliderWrap').boundingBox();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator('#sumColor')).toHaveText('أسود');
});

test('size carousel drag changes size', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.locator('#sizeCarousel').scrollIntoViewIfNeeded();
  const box = await page.locator('#sizeCarousel').boundingBox();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8 - 160, box.y + box.height / 2, { steps: 15 });
  await page.waitForTimeout(400);
  await page.mouse.up();
  await page.waitForTimeout(600);
  await expect(page.locator('#sumSize')).not.toHaveText('M');
});

test('empty submit shows validation and sends nothing', async ({ page }) => {
  const payloads = await mockOrderApi(page);
  await page.goto('/catalog.html');
  await page.click('.submit-btn');
  await expect(page.locator('#luxToast')).toBeVisible();
  expect(payloads).toHaveLength(0);
});

test('pull-to-refresh spring follows and settles back', async ({ page }) => {
  await page.goto('/catalog.html');
  const mid = await page.evaluate(async () => {
    const touch = y => new Touch({ identifier: 1, target: document.body, clientY: y });
    const fire = (type, y) => document.dispatchEvent(new TouchEvent(type, {
      touches: type === 'touchend' ? [] : [touch(y)], changedTouches: [touch(y)], bubbles: true, cancelable: true,
    }));
    fire('touchstart', 100);
    for (let y = 110; y <= 220; y += 10) {
      fire('touchmove', y);
      await new Promise(r => setTimeout(r, 16));
    }
    await new Promise(r => setTimeout(r, 250));
    const h = parseFloat(document.querySelector('.ptr-rect').getAttribute('height'));
    fire('touchend', 220);
    return h;
  });
  expect(mid).toBeGreaterThan(40);
  await page.waitForTimeout(900);
  const settled = await page.evaluate(() => ({
    h: parseFloat(document.querySelector('.ptr-rect').getAttribute('height')),
    o: document.querySelector('.ptr-shape').style.opacity,
  }));
  expect(settled.h).toBeLessThan(20);
  expect(settled.o).toBe('0');
});

test('held pull does not flick-refresh on release', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.evaluate(() => { window.__ptrMarker = 1; });
  await page.evaluate(async () => {
    const touch = y => new Touch({ identifier: 7, target: document.body, clientY: y });
    const fire = (type, y) => document.dispatchEvent(new TouchEvent(type, {
      touches: type === 'touchend' ? [] : [touch(y)],
      changedTouches: [touch(y)], bubbles: true, cancelable: true,
    }));
    fire('touchstart', 100);
    for (let y = 130; y <= 250; y += 30) {           // سحب سريع فوق 70% من العتبة
      fire('touchmove', y);
      await new Promise(r => setTimeout(r, 8));
    }
    await new Promise(r => setTimeout(r, 500));       // تثبيت: السرعة تصبح قديمة
    fire('touchend', 250);
  });
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => window.__ptrMarker)).toBe(1); // لا إعادة تحميل
});

test('completed pull shrinks shape to refresh circle', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.evaluate(async () => {
    const touch = y => new Touch({ identifier: 9, target: document.body, clientY: y });
    const fire = (type, y) => document.dispatchEvent(new TouchEvent(type, {
      touches: type === 'touchend' ? [] : [touch(y)],
      changedTouches: [touch(y)], bubbles: true, cancelable: true,
    }));
    fire('touchstart', 100);
    for (let y = 120; y <= 420; y += 20) {
      fire('touchmove', y);
      await new Promise(r => setTimeout(r, 16));
    }
    await new Promise(r => setTimeout(r, 300));
    fire('touchend', 420);
  });
  await page.waitForTimeout(500);
  const shape = await page.evaluate(() => {
    const r = document.querySelector('.ptr-rect');
    return { w: parseFloat(r.getAttribute('width')), h: parseFloat(r.getAttribute('height')),
             t: document.querySelector('.ptr-text').textContent };
  });
  expect(shape.h).toBeLessThan(30);
  expect(shape.w).toBeGreaterThan(20);
  expect(shape.t).toBe('Refreshing...');
});

test('size circles settle centered and side click selects', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.locator('#sizeCarousel').scrollIntoViewIfNeeded();
  const box = await page.locator('#sizeCarousel').boundingBox();
  // نقرة على الدائرة اليمنى تختار L وتستقر في المركز
  await page.mouse.click(box.x + box.width / 2 + 130, box.y + box.height / 2);
  await page.waitForTimeout(900);
  await expect(page.locator('#sizeCurrent')).toHaveText('L');
  const tx = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.size-item')].find(e => e.textContent === 'L');
    return el.style.transform;
  });
  expect(tx).toContain('translateX(0');
  // سحب جزئي ثم إفلات: تعود الدوائر للاستقرار لا تتجمد
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 50, box.y + box.height / 2, { steps: 8 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await page.waitForTimeout(900);
  const tx2 = await page.evaluate(() => {
    const cur = document.getElementById('sizeCurrent').textContent;
    const el = [...document.querySelectorAll('.size-item')].find(e => e.textContent === cur);
    return el.style.transform;
  });
  expect(tx2).toContain('translateX(0');
});

test('crystal spheres fall back on WebGL context loss and restore', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.locator('#sizeCarousel').scrollIntoViewIfNeeded();
  const wrap = page.locator('#sizeCarousel');
  await expect(wrap).toHaveClass(/crystal/);
  await page.evaluate(() => {
    const gl = document.querySelector('.size-crystal').getContext('webgl');
    window.__loseExt = gl.getExtension('WEBGL_lose_context');
    window.__loseExt.loseContext();
  });
  // عند فقدان السياق تعود دوائر CSS بدل اختفاء الكرات
  await expect(wrap).not.toHaveClass(/crystal/);
  await page.evaluate(() => window.__loseExt.restoreContext());
  await expect(wrap).toHaveClass(/crystal/);
});

test('size carousel is keyboard operable with radio ARIA', async ({ page }) => {
  await page.goto('/catalog.html');
  const carousel = page.locator('#sizeCarousel');
  await expect(carousel).toHaveAttribute('role', 'radiogroup');
  const radios = page.locator('#sizeCarousel .size-item[role="radio"]');
  await expect(radios).toHaveCount(4);
  await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');
  await expect(radios.nth(0)).toHaveAttribute('tabindex', '0');
  await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false');
  await expect(radios.nth(1)).toHaveAttribute('tabindex', '-1');

  // الأسهم تنقل الاختيار والتركيز معاً (يمين = المقاس الظاهر يميناً)
  await radios.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#sizeCurrent')).toHaveText('L', { timeout: 5_000 });
  await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(radios.nth(1)).toBeFocused();

  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#sizeCurrent')).toHaveText('XL', { timeout: 5_000 });
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#sizeCurrent')).toHaveText('L', { timeout: 5_000 });

  // Enter يثبّت المقاس المركَّز
  await radios.nth(3).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#sizeCurrent')).toHaveText('XXL', { timeout: 5_000 });
  await expect(radios.nth(3)).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#sumSize')).toHaveText('XXL');
});

test('no window globals coupling and lazy modules stay unloaded', async ({ page }) => {
  const requested = [];
  page.on('request', req => requested.push(req.url()));
  await page.goto('/catalog.html');
  await page.waitForTimeout(800);
  const globals = await page.evaluate(() => [
    'showToast', 'hideToast', 'zvSound', 'updateRegions', 'setDesignSurcharge',
    'closeEgg', 'changeQty', 'submitOrder', 'resetForm',
    'syncDesignMockup', 'exportDesignPNG', 'getTextDesignImage', 'tdzDesignStatus',
  ].filter(name => name in window));
  expect(globals).toEqual([]);
  // البيضة وضغطة السعر والماء لا تُحمَّل مع التحميل الأول
  for (const lazy of ['modules/egg.js', 'modules/price-longpress.js', 'modules/water.js']) {
    expect(requested.some(url => url.includes(lazy)), lazy).toBe(false);
  }
});

test('pages carry meta description and Open Graph', async ({ page }) => {
  for (const path of ['/index.html', '/catalog.html', '/spin.html', '/Terms.html', '/Policy.html']) {
    await page.goto(path);
    const desc = await page.locator('meta[name="description"]').getAttribute('content');
    expect(desc && desc.length).toBeGreaterThan(30);
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:description"]')).toHaveCount(1);
    await expect(page.locator('link[href^="assets/css/tokens.css"]')).toHaveCount(1);
  }
});

/* ── عقود منطق الواجهة (إصلاحات التدقيق) ── */

async function fillValidOrder(page) {
  await page.fill('#fName', 'Test User');
  await page.fill('#fPhone', '0550123456');
  await selectWilayaAndRegion(page);
}

test('Algiers is home-only: desk hidden, 450 shown, total includes delivery', async ({ page }) => {
  await page.goto('/catalog.html');
  await selectWilayaAndRegion(page);
  await expect(page.locator('#deliveryAmountHome')).toHaveText('450');
  await expect(page.locator('.desk-col')).toBeHidden();
  await expect(page.locator('.home-col')).toHaveClass(/selected/);
  await expect(page.locator('#priceTotalLine')).toContainText('المجموع شامل التوصيل');
  await expect(page.locator('#priceTotalLine')).toContainText('2.850');
});

test('successful payload carries items, designed pieces and expected grand total', async ({ page }) => {
  const payloads = await mockOrderApi(page, {
    statusBody: { success: true, status: 'success', pricing: { subtotal: 2400, deliveryPrice: 450, grandTotal: 2850 } },
  });
  await page.goto('/catalog.html');
  await fillValidOrder(page);
  await page.click('.submit-btn');
  await expect(page.locator('#successMsg')).toHaveClass(/show/, { timeout: 15_000 });
  await expect(page.locator('#successDetail')).toContainText('2.850');
  expect(payloads[0].items).toEqual([]);
  expect(payloads[0].deliveryMode).toBe('home');
  expect(payloads[0].deliveryPrice).toBe(450);
  expect(payloads[0].expectedGrandTotal).toBe(2850);
  expect(payloads[0].wilaya).toBe('16 - الجزائر');
  expect(payloads[0].region).toBeTruthy();
});

test('failed order (502 body) is explicit and retry uses a new orderId', async ({ page }) => {
  const payloads = [];
  let posts = 0;
  await page.route('https://botzakvela.zakvela.workers.dev/**', async route => {
    const url = route.request().url();
    if (url.includes('/order/status/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, status: 'success', pricing: { grandTotal: 2850 } }) });
    }
    payloads.push(JSON.parse(route.request().postData() || '{}'));
    posts++;
    if (posts === 1) {
      return route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ success: false, status: 'failed', error: 'TELEGRAM_SEND_FAILED' }) });
    }
    return route.fulfill({ status: 202, contentType: 'application/json', body: JSON.stringify({ success: false, status: 'processing', error: 'ORDER_PROCESSING' }) });
  });
  await page.goto('/catalog.html');
  await fillValidOrder(page);
  await page.click('.submit-btn');
  await expect(page.locator('#toastTtl')).toHaveText('لم يُستلم الطلب', { timeout: 10_000 });
  await expect(page.locator('#toastSub')).toContainText('لم يُستلم الطلب');
  await expect(page.locator('#successMsg')).not.toHaveClass(/show/);
  await page.click('.submit-btn');
  await expect(page.locator('#successMsg')).toHaveClass(/show/, { timeout: 15_000 });
  expect(payloads).toHaveLength(2);
  expect(payloads[1].orderId).not.toBe(payloads[0].orderId);
});

test('duplicate success is reported as already received with server total', async ({ page }) => {
  await page.route('https://botzakvela.zakvela.workers.dev/**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ success: true, status: 'success', duplicate: true, pricing: { grandTotal: 2850 } }),
  }));
  await page.goto('/catalog.html');
  await fillValidOrder(page);
  await page.click('.submit-btn');
  await expect(page.locator('#successMsg')).toHaveClass(/show/, { timeout: 10_000 });
  await expect(page.locator('#successDetail')).toContainText('2.850');
  await expect(page.locator('#toastSub')).toContainText('مستلم من قبل');
});

test('server pricing mismatch is surfaced, server total wins', async ({ page }) => {
  await page.route('https://botzakvela.zakvela.workers.dev/**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ success: true, status: 'success', pricing: { grandTotal: 9999 } }),
  }));
  await page.goto('/catalog.html');
  await fillValidOrder(page);
  await page.click('.submit-btn');
  await expect(page.locator('#successMsg')).toHaveClass(/show/, { timeout: 10_000 });
  await expect(page.locator('#successDetail')).toContainText('9.999');
  await expect(page.locator('#toastTtl')).toHaveText('تنبيه سعري');
});

test('Arabic message per error code and field, no raw codes', async ({ page }) => {
  await page.route('https://botzakvela.zakvela.workers.dev/**', route => route.fulfill({
    status: 400, contentType: 'application/json',
    body: JSON.stringify({ success: false, error: 'INVALID_FIELDS', fields: ['deliveryMode', 'items', 'designSurcharge'] }),
  }));
  await page.goto('/catalog.html');
  await fillValidOrder(page);
  await page.click('.submit-btn');
  await expect(page.locator('#toastSub')).toContainText('طريقة التوصيل', { timeout: 10_000 });
  await expect(page.locator('#toastSub')).toContainText('القطع الإضافية');
  await expect(page.locator('#toastSub')).not.toContainText('INVALID');
});

test('pending order resumes on load; failed pending rotates id', async ({ page }) => {
  const payloads = [];
  await page.addInitScript(() => {
    localStorage.setItem('zakvela_pending_order_v1', JSON.stringify({ orderId: 'pending-failed-1', at: Date.now() }));
  });
  await page.route('https://botzakvela.zakvela.workers.dev/**', async route => {
    const url = route.request().url();
    if (url.includes('/order/status/')) {
      return route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ success: false, status: 'failed', error: 'TELEGRAM_SEND_FAILED' }) });
    }
    payloads.push(JSON.parse(route.request().postData() || '{}'));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, status: 'success', pricing: { grandTotal: 2850 } }) });
  });
  await page.goto('/catalog.html');
  await expect(page.locator('#toastTtl')).toHaveText('لم يُستلم الطلب', { timeout: 10_000 });
  await fillValidOrder(page);
  await page.click('.submit-btn');
  await expect(page.locator('#successMsg')).toHaveClass(/show/, { timeout: 10_000 });
  expect(payloads[0].orderId).not.toBe('pending-failed-1');
});

test('design surcharge applies only to designed pieces and reprices on toggle', async ({ page }) => {
  await page.goto('/catalog.html');
  await page.locator('.qty-btn', { hasText: '+' }).click();
  await page.locator('.qty-btn', { hasText: '+' }).click();
  await expect(page.locator('#qtyNum')).toHaveText('3');
  await page.fill('#tdzTextInput', 'ZAKVELA');
  // 3×2200 + 2000 (قطعة مصممة واحدة) = 8600 دون توصيل
  await expect(page.locator('#priceTotalLine')).toContainText('8.600', { timeout: 5_000 });
  await page.locator('.mi-design-switch').first().click();
  await expect(page.locator('#priceTotalLine')).toContainText('10.600', { timeout: 5_000 });
  await page.locator('.mi-design-switch').nth(1).click();
  await expect(page.locator('#priceTotalLine')).toContainText('12.600', { timeout: 5_000 });
  await page.locator('.mi-design-switch').first().click();
  await expect(page.locator('#priceTotalLine')).toContainText('10.600', { timeout: 5_000 });
});

test('studio upload layer activates via explicit event, then deletes cleanly', async ({ page }) => {
  await page.goto('/catalog.html');
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 1200; c.height = 1200;
    const x = c.getContext('2d');
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
      x.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      x.fillRect(i * 50, j * 50, 50, 50);
    }
    x.fillStyle = '#e00'; x.font = 'bold 160px sans-serif';
    x.fillText('ZAKVELA', 120, 640);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.setInputFiles('#designFileInput', {
    name: 'design.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64'),
  });
  await expect(page.locator('#tdzDesignToggleWrap')).toBeVisible({ timeout: 10_000 });
  await page.evaluate(() => document.getElementById('tdzDesignToggleSwitch').click());
  await expect(page.locator('#tdzImageLayer')).toBeVisible();
  await expect(page.locator('#priceDesignLine')).toContainText('صورة', { timeout: 5_000 });
  await page.evaluate(() => document.getElementById('designRemoveBtn').click());
  await expect(page.locator('#tdzDesignToggleWrap')).toBeHidden();
  await expect(page.locator('#tdzImageLayer')).toBeHidden();
  await expect(page.locator('#priceDesignLine')).toBeHidden();
});

test('studio text pricing tiers are contiguous at boundaries', async ({ page }) => {
  await page.goto('/catalog.html');
  const prices = await page.evaluate(async () => {
    const m = await import('/assets/js/modules/studio-pricing.js');
    return [2, 8, 18, 19, 20, 40, 42, 100].map(px => m.getTextPriceInfo(px, 1).price);
  });
  expect(prices).toEqual([1800, 1800, 1800, 2000, 2000, 2000, 2000, 2000]);
  await expect(page.locator('#tdzSizeNum')).toHaveText('40');
});

test('quantity cap is the unified 10 and form limits/labels are wired', async ({ page }) => {
  await page.goto('/catalog.html');
  for (let i = 0; i < 12; i++) await page.locator('.qty-btn', { hasText: '+' }).click();
  await expect(page.locator('#qtyNum')).toHaveText('10');
  await expect(page.locator('#fName')).toHaveAttribute('maxlength', '80');
  await expect(page.locator('#fName')).toHaveAttribute('autocomplete', 'name');
  await expect(page.locator('#fPhone')).toHaveAttribute('inputmode', 'tel');
  await expect(page.locator('#fNotes')).toHaveAttribute('maxlength', '500');
  await expect(page.locator('label[for="fName"]')).toHaveCount(1);
  await expect(page.locator('label[for="fPhone"]')).toHaveCount(1);
});

test('spin link hidden on home (reversible), page kept', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('a[href="spin.html"]')).toBeHidden();
  const res = await page.request.get('/spin.html');
  expect(res.ok()).toBe(true);
});

test('new order resets design text and surcharge', async ({ page }) => {
  await mockOrderApi(page, {
    statusBody: { success: true, status: 'success', pricing: { grandTotal: 4850 } },
  });
  await page.goto('/catalog.html');
  await page.fill('#tdzTextInput', 'ZAKVELA');
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('tdzSaveBtn').click());
  await page.waitForFunction(() => document.getElementById('fTextDesignImage').value.startsWith('data:image/'), null, { timeout: 10_000 });
  await fillValidOrder(page);
  await page.click('.submit-btn');
  await expect(page.locator('#successMsg')).toHaveClass(/show/, { timeout: 15_000 });
  await page.click('.reset-btn');
  await expect(page.locator('#tdzTextInput')).toHaveValue('');
  await expect(page.locator('#priceDesignLine')).toBeHidden();
  const cleared = await page.evaluate(() => ({
    design: document.getElementById('fDesignImage').value,
    text: document.getElementById('fTextDesignImage').value,
  }));
  expect(cleared).toEqual({ design: '', text: '' });
});

test('brand overlay: one calm motion, no pulses or stars, Escape closes', async ({ page }) => {
  await page.goto('/catalog.html');
  await expect(page.locator('.egg-pulse, .egg-star')).toHaveCount(0);
  const mark = page.locator('#brandMark');
  const box = await mark.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.locator('#eggOverlay')).toHaveClass(/show/, { timeout: 5000 });
  await page.mouse.up();
  await expect(page.locator('#eggOverlay')).toHaveAttribute('aria-hidden', 'false');
  await expect(page.locator('.egg-card')).toHaveAttribute('role', 'dialog');
  await expect(page.locator('.egg-title')).toHaveText('ZAKVELA');
  await expect(page.locator('.egg-sub')).toHaveText('علامة جزائرية أصيلة');
  await expect(page.locator('.egg-detail-val')).toHaveText(['الجزائر', 'تويل', 'Zakvela']);
  await page.keyboard.press('Escape');
  await expect(page.locator('#eggOverlay')).not.toHaveClass(/show/);
  await expect(page.locator('#eggOverlay')).toHaveAttribute('aria-hidden', 'true');
});
