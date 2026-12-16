/* منتقي القطع الإضافية: لون ومقاس و«نفس التصميم» لكل قطعة فوق الأولى. */
import { state } from './state.js?v=9f42800c';
import { SIZES } from './slider.js?v=f4a3a185';
import { CatalogEvents, emitCatalogEvent } from './events.js?v=e868ce64';

const $ = id => document.getElementById(id);

export function createMultiPicker() {
/* ── MULTI-ITEM PICKER ── */
const ALL_SIZES = SIZES;
let itemSpecs = [];

/* إعادة التسعير عند تبديل «نفس التصميم»: الرسم على القطع المصممة فقط */
function emitDesignedPieces() {
  emitCatalogEvent(CatalogEvents.ITEMS_DESIGN_CHANGED, {
    designedPieces: 1 + itemSpecs.filter(spec => spec.applyDesign).length,
  });
}

function previewText(spec) {
  return `${spec.color === 'white' ? 'أبيض' : 'أسود'} · ${spec.size}`;
}

function updatePreview(i, card) {
  const p = card.querySelector('.mi-preview');
  if (p) p.textContent = previewText(itemSpecs[i]);
}

function setPickerDotColor(dotEl, color, index) {
  if (!itemSpecs[index]) return;
  if (itemSpecs[index].color === color) return;

  itemSpecs[index].color = color;

  const colors = dotEl.closest('.mi-colors');
  if (colors) {
    colors.querySelectorAll('.mi-dot').forEach(x => x.classList.remove('active'));
  }

  dotEl.classList.add('active');

  dotEl.classList.remove('liquid-burst');
  void dotEl.offsetWidth;
  dotEl.classList.add('liquid-burst');

  const echo = document.createElement('span');
  echo.className = 'mi-dot-echo';
  echo.style.cssText = `
    position: absolute;
    inset: 6%;
    border-radius: 28%;
    pointer-events: none;
    z-index: -2;
    opacity: 0;
    transform: scale(.92);
    background: ${color === 'white'
      ? 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.26) 0%, rgba(255,255,255,.10) 30%, transparent 70%)'
      : 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.12) 0%, rgba(255,255,255,.05) 30%, transparent 70%)'};
    animation: liquidEcho .42s .04s cubic-bezier(.22,1,.36,1) forwards;
  `;
  dotEl.appendChild(echo);

  echo.addEventListener('animationend', () => {
    dotEl.classList.remove('liquid-burst');
    echo.remove();
  }, { once: true });
}

function setPickerSize(sizeEl, size, index) {
  if (!itemSpecs[index]) return;
  itemSpecs[index].size = size;

  const sizes = sizeEl.closest('.mi-sizes');
  if (sizes) {
    sizes.querySelectorAll('.mi-size').forEach(x => x.classList.remove('active'));
  }

  sizeEl.classList.add('active');
}

function createPickerCard(spec, index) {
  const card = document.createElement('div');
  card.className = 'mi-card';
  card.style.animationDelay = `${index * 0.06}s`;

  const num = document.createElement('div');
  num.className = 'mi-num';
  num.textContent = index + 2;

  const colors = document.createElement('div');
  colors.className = 'mi-colors';

  ['white', 'black'].forEach(color => {
    const dot = document.createElement('div');
    dot.className = `mi-dot mi-dot-${color}${spec.color === color ? ' active' : ''}`;
    dot.title = color === 'white' ? 'أبيض' : 'أسود';

    dot.onclick = () => {
      setPickerDotColor(dot, color, index);
      updatePreview(index, card);
    };

    colors.appendChild(dot);
  });

  const sep = document.createElement('div');
  sep.className = 'mi-sep';

  const sizes = document.createElement('div');
  sizes.className = 'mi-sizes';

  ALL_SIZES.forEach(size => {
    const btn = document.createElement('div');
    btn.className = `mi-size${spec.size === size ? ' active' : ''}`;
    btn.textContent = size;

    btn.onclick = () => {
      setPickerSize(btn, size, index);
      updatePreview(index, card);
    };

    sizes.appendChild(btn);
  });

  const preview = document.createElement('div');
  preview.className = 'mi-preview';
  preview.id = `mi-preview-${index}`;
  preview.textContent = previewText(spec);

  const designToggle = document.createElement('div');
designToggle.className = 'mi-design-toggle';
designToggle.innerHTML = `
  <label class="mi-design-lbl">
    <div class="mi-design-switch ${spec.applyDesign ? 'on' : ''}" data-idx="${index}" role="switch" aria-checked="${spec.applyDesign ? 'true' : 'false'}" aria-label="نفس التصميم للقطعة ${index + 2}" tabindex="0">
      <div class="mi-design-knob"></div>
    </div>
    <span>نفس التصميم</span>
  </label>`;
const designSwitch = designToggle.querySelector('.mi-design-switch');
function toggleDesign() {
  const spec = itemSpecs[designSwitch.dataset.idx];
  spec.applyDesign = !spec.applyDesign;
  designSwitch.classList.toggle('on', spec.applyDesign);
  designSwitch.setAttribute('aria-checked', spec.applyDesign ? 'true' : 'false');
  emitDesignedPieces();
}
designSwitch.onclick = toggleDesign;
designSwitch.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleDesign(); }
});
const topRow = document.createElement('div');
topRow.style.cssText = 'display:flex;align-items:center;gap:14px;width:100%';
topRow.append(num, colors, sep, sizes, preview);
card.style.flexDirection = 'column';
card.style.alignItems = 'stretch';
card.append(topRow, designToggle);
  return card;
}

function buildPicker(qty) {
  const wrap = $('multiPickerWrap');
  const picker = $('multiPicker');

  if (!wrap || !picker) return;

  const extra = qty - 1;

  if (extra <= 0) {
    wrap.style.display = 'none';
    itemSpecs = [];
    picker.innerHTML = '';
    emitDesignedPieces();
    return;
  }

  const prevSpecs = itemSpecs.slice();
  itemSpecs = [];

  wrap.style.display = 'flex'; // .form-group عمودي؛ صريح ليتجاوز .u-hidden
  picker.innerHTML = '';

  const fragment = document.createDocumentFragment();

  for (let i = 0; i < extra; i++) {
    const spec = prevSpecs[i] || {
      color: state.slide === 0 ? 'white' : 'black',
      size: SIZES[state.size],
      applyDesign: false
    };

    itemSpecs.push(spec);
    fragment.appendChild(createPickerCard(spec, i));
  }

  picker.appendChild(fragment);
  emitDesignedPieces();
}

  return { buildPicker, getItemSpecs: () => itemSpecs };
}
