'use strict';

// بصمة أصول تلقائية: hash محتوى كل JS/CSS محلي يُكتب في مراجع ?v=
// في كل الصفحات وimports الوحدات، فلا كسر ذاكرة يدوي بعد اليوم.
// شغّله قبل كل نشر: npm run fingerprint
// التكرار حتى الاستقرار يضمن أن تغيّر وحدة يغيّر بصمة مستورديها أيضاً.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const PAGES = ['index.html', 'catalog.html', 'spin.html', 'Terms.html', 'Policy.html'];

function listJs(dir) {
  return fs.readdirSync(dir, { recursive: true })
    .map(String).filter(f => f.endsWith('.js'))
    .map(f => path.join(dir, f));
}
const jsFiles = listJs(path.join(root, 'assets/js'));
const hashOf = file => crypto.createHash('sha256')
  .update(fs.readFileSync(file)).digest('hex').slice(0, 8);

// مرجع أصل محلي: مسار نسبي ينتهي .js/.css مع ?v= اختيارية
const REF = /((?:assets\/|\.\/|\.\.\/)[\w\-./]+\.(?:js|css))(?:\?v=[\w-]+)?/g;

function rewrite(file) {
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(REF, (match, ref) => {
    const target = path.resolve(path.dirname(file), ref);
    if (!target.startsWith(root) || !fs.existsSync(target)) return match;
    return `${ref}?v=${hashOf(target)}`;
  });
  if (after !== before) fs.writeFileSync(file, after);
  return after !== before;
}

const updated = new Set();
for (let pass = 0; pass < 10; pass++) {
  const changed = [...PAGES.map(p => path.join(root, p)), ...jsFiles].filter(rewrite);
  changed.forEach(f => updated.add(path.relative(root, f)));
  if (!changed.length) break;
}
console.log(updated.size
  ? `fingerprint: updated ${[...updated].join(', ')}`
  : 'fingerprint: all asset references up to date');
