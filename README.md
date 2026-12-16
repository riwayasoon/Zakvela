# Zakvela — zakvela.shopping

Static site (GitHub Pages). Orders go to the Botzakvela Cloudflare Worker.

## Structure

- `index.html` / `catalog.html` / `spin.html` — pages (markup only)
- `Terms.html` / `Policy.html` — legal pages linked from footers
- `sitemap.xml` / `robots.txt` — spin excluded until 360 frames exist
- `assets/css/` — `tokens.css` first on every page (shared variables,
  topbar, focus/reduced-motion), then per-page sheets; catalog CSS split
  into base/form/price/studio (cascade order matters), plus
  `pull-refresh.css` shared by index/catalog only
- `assets/js/catalog.js` — catalog coordinator (wiring + lazy loading)
- `assets/js/catalog-studio.js` — design studio, lazy-loaded on approach,
  first interaction, or before order submit (never blocks an order)
- `assets/js/modules/` — catalog/studio modules; cross-module talk only
  through `modules/events.js` (named events, no window globals)
- `assets/js/modules/data.js` — wilaya regions + delivery price table
  (display copy; the backend copy in Botzakvela `src/shared/pricing.js`
  is authoritative and `check-constants.js` verifies they match)

## Checks (all enforced in CI)

- `scripts/fingerprint.js` — content-hash cache-busting into every local
  JS/CSS reference (`?v=<hash>`). **Run `npm run fingerprint` before
  every publish**; never bump `?v=` by hand. CI fails on a dirty diff.
- `scripts/check.js` — referenced files exist, JS parses, 58-wilaya
  tables consistent, no inline styles / `unsafe-inline`, spin-frame
  state, sitemap/robots, plus the two checks below
- `scripts/check-constants.js` — frontend constants (price/old/discount/
  surcharges/colors/sizes/phone/delivery table/HTML+JSON-LD price) vs
  the backend product model in `../Botzakvela/src/shared/`, or the
  documented `scripts/constants-snapshot.json` when standalone (CI).
  Refresh the snapshot with `--write-snapshot` after a backend change.
- `scripts/check-heads.js` — the five page heads stay consistent
  (canonical/OG/twitter/theme-color/favicon/preconnect/font weights)
- `scripts/smoke.js` — loads every page in jsdom, fails on JS errors
- `npm test` — check + ESLint + smoke (dev tooling only; site is static)
- `e2e/` — Playwright tests with mocked order network (`npm run e2e`;
  first run: `npx playwright install chromium`)
- `.github/workflows/ci.yml` — fingerprint-clean + check + lint + smoke
  + E2E (needs the workflows permission granted to run at all)
- `docs/behavior-contracts.md`, `docs/module-map.md` — current behavior
  contracts + module map

Known gap: `spin.html` expects 360° frames under `images/360/` that are
not in the repo; its home link stays hidden until they exist.
