'use strict';
// فحص سلامة الموقع الثابت:
// 1) كل ملف محلي مُشار إليه في HTML موجود  2) كل JS سليم نحوياً
// 3) جدولا الولايات/الأسعار متطابقان المفاتيح و58 ولاية بأسعار صالحة
// 4) لا أنماط مضمّنة ولا unsafe-inline (بند 25)  5) أصول spin (بند 23)
// 6) sitemap/robots (بند 30)  7) ثوابت الواجهة↔الخلفية واتساق الرؤوس
//    عبر check-constants.js وcheck-heads.js (بندا 16/26)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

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

for (const rel of fs.readdirSync(path.join(root, 'assets/js'), { recursive: true })) {
  if (!String(rel).endsWith('.js')) continue;
  const code = fs.readFileSync(path.join(root, 'assets/js', rel), 'utf8')
    .replace(/^import .*$/gm, '').replace(/export (const|async function|function)/g, '$1');
  try { new vm.Script(code, { filename: String(rel) }); }
  catch (err) { fail(`SYNTAX ${rel}: ${err.message}`); }
}

const dataCtx = {};
vm.runInNewContext(
  fs.readFileSync(path.join(root, 'assets/js/modules/data.js'), 'utf8').replace(/export const/g, 'const') +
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

/* 4) CSP بلا unsafe-inline: أي style= أو <style> يكسر ذلك صامتاً في
   المتصفح، فيُمنع هنا بدل اكتشافه بصرياً بعد النشر. تعديلات CSSOM
   (el.style.x) لا تحتاج unsafe-inline وتبقى مسموحة. */
for (const page of ['index.html', 'catalog.html', 'spin.html', 'Terms.html', 'Policy.html']) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  if (/\sstyle="/.test(html)) fail(`INLINE STYLE in ${page} (CSP style-src has no unsafe-inline)`);
  if (/<style[\s>]/.test(html)) fail(`<style> block in ${page} (CSP style-src has no unsafe-inline)`);
  if (html.includes("'unsafe-inline'")) fail(`unsafe-inline still in ${page} CSP`);
}

/* 5) أصول spin 360: الإطارات غير موجودة والرابط مخفي بقرار موثق، فالغياب
   الكامل تحذير لا فشل — لكن إطارات جزئية أو رابط ظاهر بلا إطارات فشل،
   لأنهما تجربة مكسورة للزائر لا حالة مقصودة. */
{
  const spinJs = fs.readFileSync(path.join(root, 'assets/js/spin.js'), 'utf8');
  const total = Number((spinJs.match(/totalFrames:\s*(\d+)/) || [])[1]) || 0;
  const dirs = [...spinJs.matchAll(/'(images\/360\/\w+\/)'/g)].map(m => m[1]);
  let present = 0;
  let expected = 0;
  for (const dir of dirs) {
    for (let n = 1; n <= total; n++) {
      expected++;
      const name = `frame-${String(n).padStart(3, '0')}.webp`;
      if (fs.existsSync(path.join(root, dir, name))) present++;
    }
  }
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const spinLink = (indexHtml.match(/<a[^>]*href="spin\.html"[^>]*>/) || [''])[0];
  const linkHidden = /\bhidden\b/.test(spinLink);
  if (present === 0 && linkHidden) {
    console.warn(`WARN spin 360 frames absent (${expected} expected) and home link hidden — documented state, not a failure`);
  } else if (present < expected) {
    fail(`spin 360 frames partial: ${present}/${expected} present (link hidden=${linkHidden})`);
  } else if (!linkHidden) {
    console.log('spin 360 frames complete and link visible');
  }
}

/* 6) sitemap/robots: كل URL في الخريطة صفحة موجودة، وrobots يشير إليها */
{
  const sitemapPath = path.join(root, 'sitemap.xml');
  const robotsPath = path.join(root, 'robots.txt');
  if (!fs.existsSync(sitemapPath)) fail('MISSING sitemap.xml');
  else {
    const xml = fs.readFileSync(sitemapPath, 'utf8');
    for (const [, url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const rel = url.replace('https://zakvela.shopping/', '') || 'index.html';
      if (!fs.existsSync(path.join(root, rel))) fail(`sitemap URL has no file: ${url}`);
    }
  }
  if (!fs.existsSync(robotsPath)) fail('MISSING robots.txt');
  else if (!fs.readFileSync(robotsPath, 'utf8').includes('Sitemap: https://zakvela.shopping/sitemap.xml')) {
    fail('robots.txt does not declare the sitemap');
  }
}

/* 7) فحوص متخصصة في سكربتاتها — فشلها فشل check */
for (const script of ['check-constants.js', 'check-heads.js']) {
  try {
    execFileSync(process.execPath, [path.join(__dirname, script)], { stdio: 'inherit' });
  } catch {
    fail(`${script} failed`);
  }
}

if (failed) process.exit(1);
console.log('site check ok');
