/* ورقة الاختيار السفلية (ولاية/بلدية وأي قائمة مستقبلية). */
import { CatalogEvents, emitCatalogEvent } from './events.js?v=e868ce64';
const $ = id => document.getElementById(id);

export function createSheet() {
  /* ══════════════════════════════════════
     LUXURY BOTTOM-SHEET SELECT SYSTEM
  ══════════════════════════════════════ */
  let sheetOpen = false;
  let sheetOnSelect = null;
  let currentItems = [];
  let currentSelected = null;

  const overlay = $('luxSheetOverlay');
  const sheetTitleEl = $('luxSheetTitle');
  const sheetSearch  = $('luxSheetSearch');
  const sheetList    = $('luxSheetList');

  function openSheet(mode, title, items, selectedValue, onSelect) {
    sheetOnSelect = onSelect;
    sheetTitleEl.textContent = title;
    sheetSearch.value = '';
    renderSheetItems(items, selectedValue);
    overlay.classList.add('show');
    sheetOpen = true;
    document.body.style.overflow = 'hidden';
    setTimeout(() => sheetSearch.focus(), 400);
    // عناصر البحث/المختار حالة داخلية تُقرأ بالواجهة العامة أسفله،
    // لا خصائص خاصة على عنصر DOM يقرأها المستدعي (كسر تغليف سابق)
    currentItems = items;
    currentSelected = selectedValue;
  }

  function closeSheet() {
    overlay.classList.remove('show');
    sheetOpen = false;
    document.body.style.overflow = '';
    sheetSearch.value = '';
  }

  function renderSheetItems(items, selectedValue, filterText) {
    const filtered = filterText
      ? items.filter(it => it.toLowerCase().includes(filterText.toLowerCase()))
      : items;

    sheetList.innerHTML = '';
    if (!filtered.length) {
      sheetList.innerHTML = '<div class="lux-sheet-empty">لا توجد نتائج</div>';
      return;
    }
    filtered.forEach(item => {
      const row = document.createElement('div');
      row.className = 'lux-sheet-item' + (item === selectedValue ? ' selected' : '');
      const label = document.createElement('span');
      label.className = 'lux-sheet-item-label';
      label.textContent = item;
      const check = document.createElement('div');
      check.className = 'lux-sheet-check';
      const dot = document.createElement('div');
      dot.className = 'lux-sheet-check-dot';
      check.appendChild(dot);
      row.append(label, check);
      row.addEventListener('click', () => {
        // Update selected in list
        sheetList.querySelectorAll('.lux-sheet-item').forEach(r => r.classList.remove('selected'));
        row.classList.add('selected');
        currentSelected = item;
        if (sheetOnSelect) sheetOnSelect(item);
        setTimeout(closeSheet, 180);
      });
      sheetList.appendChild(row);
    });
    // Scroll to selected
    const sel = sheetList.querySelector('.selected');
    if (sel) sel.scrollIntoView({ block: 'center' });
  }

  // Search filter — handled in INIT with clear button wiring

  // Close on overlay bg tap
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeSheet();
  });

  // Escape key
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (sheetOpen) closeSheet();
      else emitCatalogEvent(CatalogEvents.EGG_CLOSE_REQUEST);
    }
  });

  return {
    openSheet, closeSheet, renderSheetItems, overlay, sheetSearch,
    get isOpen() { return sheetOpen; },
    // إعادة رسم بقائمة البحث الحالية — المستدعي لا يعرف تفاصيل التخزين
    refreshItems(filterText = '') {
      renderSheetItems(currentItems, currentSelected, filterText);
    },
  };
}
