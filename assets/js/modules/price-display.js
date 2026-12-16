/* عرض السعر: سعر القطعة، الخصم، سطر التخصيص، والمجموع. */
import { BASE_PRICE, BASE_PRICE_OLD, getDiscountByQty, roundPrice } from './pricing.js?v=b91b8b51';
import { state } from './state.js?v=96355c04';
import { CatalogEvents, onCatalogEvent } from './events.js?v=65af0e83';

export function createPriceDisplay({ ui }) {
/* ── PRICE SYSTEM ── */

function updatePriceDisplay(qty) {
  if (!ui.priceAmount) return;

  const discount    = getDiscountByQty(qty);
  const unitPrice   = roundPrice(BASE_PRICE * (1 - discount / 100));
  const surcharge   = state.designSurcharge || 0;
  const unitFinal   = unitPrice + surcharge;

  // ✅ السعر القديم ثابت دائمًا — لا يُخصَّم
  const oldUnit     = roundPrice(BASE_PRICE_OLD);
  const total       = unitFinal * qty;

  // Animation
  ui.priceAmount.style.transition = 'none';
  ui.priceAmount.style.transform  = 'translateY(-6px)';
  ui.priceAmount.style.opacity    = '0';

  setTimeout(() => {
    ui.priceAmount.textContent = unitFinal.toLocaleString('ar-DZ');

    if (ui.priceOld) {
      ui.priceOld.textContent = oldUnit.toLocaleString('ar-DZ') + ' دج';
      ui.priceOld.style.display = oldUnit > unitFinal ? 'inline' : 'none';
    }

    ui.priceAmount.style.transition = 'transform .3s cubic-bezier(.22,1,.36,1), opacity .25s ease';
    ui.priceAmount.style.transform  = 'translateY(0)';
    ui.priceAmount.style.opacity    = '1';
  }, 120);

  // Badge
  if (discount > 0) {
    ui.priceBadge.textContent         = `خصم ${discount}%`;
    ui.priceBadge.style.background    = 'rgba(60,220,130,.12)';
    ui.priceBadge.style.borderColor   = 'rgba(60,220,130,.3)';
    ui.priceBadge.style.color         = '#3cdc82';
    ui.priceLabelUnit.textContent     = 'سعر القطعة بعد الخصم';
  } else {
    ui.priceBadge.textContent         = 'السعر النهائي';
    ui.priceBadge.style.background    = 'rgba(255,255,255,.08)';
    ui.priceBadge.style.borderColor   = 'rgba(255,255,255,.14)';
    ui.priceBadge.style.color         = 'rgba(255,255,255,.7)';
    ui.priceLabelUnit.textContent     = 'سعر القطعة الواحدة';
  }

  // Design surcharge line
  
const dl = document.getElementById('priceDesignLine');
  if (dl) {
    if (surcharge > 0) {
      const parts = [];
      if (state.designBreakdown.text) {
        const t = state.designBreakdown.text;
        const areaTxt = t.areaCm2 ? ` (${t.areaCm2} سم²)` : '';
        parts.push(`نص${areaTxt} +${t.price} دج`);
      }
      if (state.designBreakdown.image) {
        const im = state.designBreakdown.image;
        const areaTxt = im.areaCm2 ? ` (${im.areaCm2} سم²)` : '';
        parts.push(`صورة${areaTxt} +${im.price} دج`);
      }
      dl.textContent = `تخصيص: ${parts.join(' · ')}`;
      dl.style.display = 'block';
    } else {
      dl.style.display = 'none';
    }
  }
  // Total line
  if (ui.priceTotalLine) {
    if (qty > 1 || surcharge > 0) {
      ui.priceTotalLine.textContent  = `المجموع: ${total.toLocaleString('ar-DZ')} دج`;
      ui.priceTotalLine.style.display = 'block';
    } else {
      ui.priceTotalLine.style.display = 'none';
    }
  }
}

function setDesignSurcharge(amount, breakdown) {
  state.designSurcharge = Math.max(0, Math.round(amount || 0));
  state.designBreakdown = breakdown || { text: null, image: null };
  const qty = parseInt(ui.fQty?.value, 10) || 1;
  updatePriceDisplay(qty);
}

  // رسوم التخصيص تصل من الاستوديو عبر عقد الأحداث (events.js) لا window
  onCatalogEvent(CatalogEvents.DESIGN_SURCHARGE, ({ amount, breakdown }) => {
    setDesignSurcharge(amount, breakdown);
  });

  return { updatePriceDisplay };
}
