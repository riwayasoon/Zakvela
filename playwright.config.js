'use strict';
// اختبارات توصيف E2E: متصفح حقيقي + شبكة طلبات محاكاة، بلا طلبات حقيقية.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 390, height: 844 },
    locale: 'ar-DZ',
  },
  webServer: {
    command: 'python3 -m http.server 4173 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4173/catalog.html',
    reuseExistingServer: true,
    timeout: 15_000,
  },
});
