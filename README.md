# Zakvela — zakvela.shopping

Static site (GitHub Pages). Orders go to the Botzakvela backend on Render.

## Structure

- `index.html` / `catalog.html` / `spin.html` — pages (markup only)
- `assets/css/` — one stylesheet per page
- `assets/js/catalog-data.js` — wilaya regions + delivery price table
  (display copy; the backend copy in Botzakvela `src/pricing.js` is
  authoritative — update both together)
- `assets/js/catalog.js` — catalog, pricing display, order submission
- `assets/js/catalog-studio.js` — text/image design studio
- `assets/js/index.js`, `assets/js/spin.js` — page scripts
- `scripts/check.js` — verifies referenced local files exist and JS parses
  (`node scripts/check.js`, also run in CI)

Known gaps: `Terms.html` / `Policy.html` are linked but do not exist yet;
`spin.html` expects 360° frames under `images/360/` that are not in the repo.
