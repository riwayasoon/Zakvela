# Zakvela — zakvela.shopping

Static site (GitHub Pages). Orders go to the Botzakvela backend on Render.

## Structure

- `index.html` / `catalog.html` / `spin.html` — pages (markup only)
- `assets/css/` — stylesheets per page; catalog CSS split into base/form/price/studio (cascade order matters)
- `Terms.html` / `Policy.html` — legal pages linked from footers
- `assets/js/catalog-data.js` — wilaya regions + delivery price table
  (display copy; the backend copy in Botzakvela `src/pricing.js` is
  authoritative — update both together)
- `assets/js/catalog.js` — catalog, pricing display, order submission
- `assets/js/catalog-studio.js` — text/image design studio
- `assets/js/index.js`, `assets/js/spin.js` — page scripts
- `scripts/check.js` — referenced files exist, JS parses, wilaya/pricing tables consistent (58 wilayas)
- `scripts/smoke.js` — loads every page in jsdom and fails on JS errors
- `npm test` — check + ESLint + smoke (dev tooling only; site stays static)
- `e2e/` — Playwright characterization tests with mocked order network (`npm run e2e`;
  first run: `npx playwright install chromium`)
- `docs/behavior-contracts.md`, `docs/module-map.md` — frozen behavior + module split plan

Known gap: `spin.html` expects 360° frames under `images/360/` that are not in the repo.
