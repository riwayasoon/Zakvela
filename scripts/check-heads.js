'use strict';
/* فحص اتساق رؤوس الصفحات الخمس (بند 26).
   لماذا فحص لا قالب توليد: خمس صفحات ثابتة لا تبرر خطوة بناء/قالباً
   ثقيلاً يكسر نموذج «HTML مباشر قابل للنشر كما هو»؛ الفحص الآلي يمسك
   التفاوت (وهو سبب غياب favicon/preconnect عن الشروط/الخصوصية سابقاً)
   بلا أي تغيير في طريقة النشر. يُستدعى من scripts/check.js. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const PAGES = {
  'index.html': 'https://zakvela.shopping/',
  'catalog.html': 'https://zakvela.shopping/catalog.html',
  'spin.html': 'https://zakvela.shopping/spin.html',
  'Terms.html': 'https://zakvela.shopping/Terms.html',
  'Policy.html': 'https://zakvela.shopping/Policy.html',
};
let failed = false;
const fail = msg => { console.error(`HEAD: ${msg}`); failed = true; };

let fontHref = null;
for (const [page, canonical] of Object.entries(PAGES)) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  const head = (html.match(/<head>([\s\S]*?)<\/head>/) || [])[1] || '';
  const need = [
    [/charset="UTF-8"/i, 'charset'],
    [/Content-Security-Policy/, 'CSP'],
    [/name="referrer"/, 'referrer'],
    [/name="viewport"/, 'viewport'],
    [/<title>[^<]+<\/title>/, 'title'],
    [/name="description" content="[^"]{30,}"/, 'meta description'],
    [/property="og:type"/, 'og:type'],
    [/property="og:title"/, 'og:title'],
    [/property="og:description"/, 'og:description'],
    [/property="og:image" content="https:\/\/zakvela\.shopping\/[^"]+\.png"/, 'og:image (png)'],
    [/name="twitter:card"/, 'twitter:card'],
    [/name="theme-color"/, 'theme-color'],
    [/rel="icon" href="assets\/img\/favicon\.png"/, 'favicon'],
    [/rel="apple-touch-icon"/, 'apple-touch-icon'],
    [/rel="preconnect" href="https:\/\/fonts\.googleapis\.com"/, 'preconnect googleapis'],
    [/rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin/, 'preconnect gstatic'],
    [/assets\/css\/tokens\.css\?v=[\w-]+/, 'tokens.css fingerprinted'],
  ];
  for (const [re, label] of need) if (!re.test(head)) fail(`${page} missing ${label}`);
  if (/user-scalable\s*=\s*no|maximum-scale/.test(head)) fail(`${page} viewport blocks zoom (a11y)`);
  if (head.includes("'unsafe-inline'")) fail(`${page} CSP still allows unsafe-inline`);
  const canon = (head.match(/rel="canonical" href="([^"]+)"/) || [])[1];
  if (canon !== canonical) fail(`${page} canonical=${canon} expected ${canonical}`);
  const ogUrl = (head.match(/property="og:url" content="([^"]+)"/) || [])[1];
  if (ogUrl !== canonical) fail(`${page} og:url=${ogUrl} expected ${canonical}`);
  const font = (head.match(/href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/) || [])[1];
  if (!font) fail(`${page} missing Tajawal stylesheet`);
  else if (fontHref === null) fontHref = font;
  else if (font !== fontHref) fail(`${page} Tajawal weights differ: ${font} vs ${fontHref}`);
  // tokens.css أول ورقة أنماط محلية دائماً (ترتيب التتابع عقد موثق)
  const firstCss = (head.match(/rel="stylesheet" href="(assets\/css\/[^"?]+)/) || [])[1];
  if (firstCss !== 'assets/css/tokens.css') fail(`${page} first local stylesheet is ${firstCss}, expected tokens.css`);
}

if (failed) process.exit(1);
console.log('heads check ok (5 pages consistent)');
