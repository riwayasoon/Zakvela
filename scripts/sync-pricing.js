'use strict';
// يولّد جدول أسعار التوصيل في الواجهة من مصدر الخادم الوحيد
// (Botzakvela/src/pricing.js) حتى لا يتباعد الجدولان.
// الاستعمال: node scripts/sync-pricing.js [مسار pricing.js للخادم]
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const serverPricing = process.argv[2] ||
  path.join(__dirname, '..', '..', 'Botzakvela', 'src', 'pricing.js');
if (!fs.existsSync(serverPricing)) {
  console.error(`Server pricing not found: ${serverPricing}`);
  process.exit(1);
}
const { createRequire } = require('module');
const ctx = { module: { exports: {} }, exports: {}, require: createRequire(serverPricing) };
vm.runInNewContext(fs.readFileSync(serverPricing, 'utf8'), ctx, { filename: serverPricing });
const table = ctx.module.exports.DELIVERY_PRICES || ctx.exports.DELIVERY_PRICES;
if (!table || Object.keys(table).length !== 58) {
  console.error('DELIVERY_PRICES missing or not 58 wilayas');
  process.exit(1);
}
const dataPath = path.join(__dirname, '..', 'assets', 'js', 'modules', 'data.js');
const src = fs.readFileSync(dataPath, 'utf8');
const block = 'export const DELIVERY_PRICES = ' + JSON.stringify(table, null, 1) + ';';
const next = src.replace(/export const DELIVERY_PRICES = \{[\s\S]*?\n\};/, block);
if (next === src) { console.error('DELIVERY_PRICES block not found in data.js'); process.exit(1); }
fs.writeFileSync(dataPath, next);
console.log('delivery prices synced from server pricing (58 wilayas)');
