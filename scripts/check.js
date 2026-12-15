'use strict';
// فحص سلامة الموقع الثابت:
// 1) كل ملف محلي مُشار إليه في HTML موجود  2) كل JS سليم نحوياً
// 3) جدولا الولايات/الأسعار متطابقان المفاتيح و58 ولاية بأسعار صالحة
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
let failed = false;
const fail = msg => { console.error(msg); failed = true; };

for (const page of ['index.html', 'catalog.html', 'spin.html', 'Terms.html', 'Policy.html']) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(https?:|data:|blob:|#|mailto:)/.test(ref)) continue;
    if (!fs.existsSync(path.join(root, ref.split(/[?#]/)[0]))) fail(`MISSING ${ref} referenced by ${page}`);
  }
}

for (const name of fs.readdirSync(path.join(root, 'assets/js'))) {
  if (!name.endsWith('.js')) continue;
  try { new vm.Script(fs.readFileSync(path.join(root, 'assets/js', name), 'utf8'), { filename: name }); }
  catch (err) { fail(`SYNTAX ${name}: ${err.message}`); }
}

const dataCtx = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/js/catalog-data.js'), 'utf8') +
  ';this.DZ_REGIONS = DZ_REGIONS; this.DELIVERY_PRICES = DELIVERY_PRICES;', dataCtx);
const regionKeys = Object.keys(dataCtx.DZ_REGIONS);
const priceKeys = Object.keys(dataCtx.DELIVERY_PRICES);
if (regionKeys.length !== 58) fail(`DZ_REGIONS has ${regionKeys.length} wilayas, expected 58`);
if (priceKeys.length !== 58) fail(`DELIVERY_PRICES has ${priceKeys.length} wilayas, expected 58`);
for (const key of regionKeys) if (!dataCtx.DELIVERY_PRICES[key]) fail(`No delivery price for ${key}`);
for (const [key, info] of Object.entries(dataCtx.DELIVERY_PRICES)) {
  if (!(info.home > 0)) fail(`Invalid home price for ${key}`);
  if (info.desk !== null && info.desk !== undefined && !(info.desk > 0)) fail(`Invalid desk price for ${key}`);
}

if (failed) process.exit(1);
console.log('site check ok');
