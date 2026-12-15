'use strict';
// فحص جودة لسكربتات المتصفح: متغيرات غير معرفة/غير مستعملة وأخطاء منطقية.
const browserGlobals = {
  window: 'readonly', document: 'readonly', console: 'readonly', navigator: 'readonly',
  location: 'readonly', sessionStorage: 'readonly', localStorage: 'readonly',
  setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly',
  requestAnimationFrame: 'readonly', cancelAnimationFrame: 'readonly',
  fetch: 'readonly', URL: 'readonly', Blob: 'readonly', FileReader: 'readonly', Image: 'readonly',
  IntersectionObserver: 'readonly', MutationObserver: 'readonly', ResizeObserver: 'readonly',
  AudioContext: 'readonly', webkitAudioContext: 'readonly', crypto: 'readonly',
  getComputedStyle: 'readonly', performance: 'readonly', devicePixelRatio: 'readonly', AbortController: 'readonly', FontFace: 'readonly', HTMLCanvasElement: 'readonly', matchMedia: 'readonly', alert: 'readonly',
  DZ_REGIONS: 'readonly', DELIVERY_PRICES: 'readonly',
};
module.exports = [
  {
    files: ['assets/js/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: browserGlobals },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^(DZ_REGIONS|DELIVERY_PRICES)$' }],
      'eqeqeq': ['warn', 'smart'],
    },
  },
  {
    files: ['scripts/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: { console: 'readonly', process: 'readonly', __dirname: 'readonly', require: 'readonly', module: 'readonly', setTimeout: 'readonly' } },
    rules: { 'no-undef': 'error', 'no-unused-vars': 'error' },
  },
];
