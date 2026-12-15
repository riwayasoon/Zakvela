'use strict';
// فحص سلامة الموقع الثابت: كل ملف محلي مُشار إليه في HTML موجود، وكل JS سليم نحوياً.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
let failed = false;
const KNOWN_MISSING = new Set(['Terms.html', 'Policy.html']); // روابط موجودة بلا صفحات — تحتاج نصاً قانونياً من المالك

for (const page of ['index.html', 'catalog.html', 'spin.html']) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(https?:|data:|blob:|#|mailto:)/.test(ref)) continue;
    const file = path.join(root, ref.split(/[?#]/)[0]);
    if (!fs.existsSync(file)) {
      if (KNOWN_MISSING.has(ref)) console.warn(`WARN known missing ${ref} referenced by ${page}`);
      else { console.error(`MISSING ${ref} referenced by ${page}`); failed = true; }
    }
  }
}

for (const dir of ['assets/js']) {
  for (const name of fs.readdirSync(path.join(root, dir))) {
    if (!name.endsWith('.js')) continue;
    try { new vm.Script(fs.readFileSync(path.join(root, dir, name), 'utf8'), { filename: name }); }
    catch (err) { console.error(`SYNTAX ${name}: ${err.message}`); failed = true; }
  }
}

if (failed) process.exit(1);
console.log('site check ok');
