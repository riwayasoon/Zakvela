/* عرض السعر: سعر القطعة، الخصم، سطر التخصيص، والمجموع شامل التوصيل.
   الحساب كله في computeQuote النقية؛ هنا عرض فقط. */
import { BASE_PRICE_OLD, computeQuote, roundPrice } from './pricing.js?v=48467933';
import { state } from './state.js?v=9f42800c';
import { CatalogEvents, onCatalogEvent } from './events.js?v=e868ce64';

export function createPriceDisplay({ ui }) {
  const fmt = n => n.toLocaleString('ar-DZ');

  function getPriceQuote(qty) {
    return computeQuote({
      qty: qty ?? (parseInt(ui.fQty?.value, 10) || 1),
      designSurcharge: state.designSurcharge,
      designedPieces: state.designedPieces,
      deliveryPrice: state.deliveryPrice,
    });
  }

  function updatePriceDisplay(qty) {
    if (!ui.priceAmount) return;
    const quote = getPriceQuote(qty);
    const { discount, designSurcharge: surcharge, unitFinal } = quote;
    const oldUnit = roundPrice(BASE_PRICE_OLD);

    // Animation
    ui.priceAmount.style.transition = 'none';
    ui.priceAmount.style.transform = 'translateY(-6px)';
    ui.priceAmount.style.opacity = '0';

    setTimeout(() => {
      ui.priceAmount.textContent = fmt(unitFinal);

      if (ui.priceOld) {
        ui.priceOld.textContent = fmt(oldUnit) + ' دج';
        ui.priceOld.style.display = oldUnit > unitFinal ? 'inline' : 'none';
      }

      ui.priceAmount.style.transition = 'transform .3s cubic-bezier(.22,1,.36,1), opacity .25s ease';
      ui.priceAmount.style.transform = 'translateY(0)';
      ui.priceAmount.style.opacity = '1';
    }, 120);

    // Badge
    if (discount > 0) {
      ui.priceBadge.textContent = `خصم ${discount}%`;
      ui.priceBadge.style.background = 'rgba(60,220,130,.12)';
      ui.priceBadge.style.borderColor = 'rgba(60,220,130,.3)';
      ui.priceBadge.style.color = '#3cdc82';
      ui.priceLabelUnit.textContent = 'سعر القطعة بعد الخصم';
    } else {
      ui.priceBadge.textContent = 'السعر النهائي';
      ui.priceBadge.style.background = 'rgba(255,255,255,.08)';
      ui.priceBadge.style.borderColor = 'rgba(255,255,255,.14)';
      ui.priceBadge.style.color = 'rgba(255,255,255,.7)';
      ui.priceLabelUnit.textContent = 'سعر القطعة الواحدة';
    }

    // Design surcharge line — الرسم على القطع المصممة فقط، ويُذكر عددها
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
        const piecesTxt = quote.qty > 1
          ? ` × ${quote.designedPieces} ${quote.designedPieces === 1 ? 'قطعة مصممة' : 'قطع مصممة'}`
          : '';
        dl.textContent = `تخصيص: ${parts.join(' · ')}${piecesTxt}`;
        dl.style.display = 'block';
      } else {
        dl.style.display = 'none';
      }
    }

    // Total line — دائماً ظاهرة: شاملة التوصيل متى عُرف، ومصرّحة بغير ذلك
    if (ui.priceTotalLine) {
      ui.priceTotalLine.textContent = quote.grandTotal !== null
        ? `المجموع شامل التوصيل: ${fmt(quote.grandTotal)} دج (المنتجات ${fmt(quote.subtotal)} + التوصيل ${fmt(quote.deliveryPrice)})`
        : `المجموع دون التوصيل: ${fmt(quote.subtotal)} دج — اختر الولاية لمعرفة المجموع النهائي`;
      ui.priceTotalLine.style.display = 'block';
    }
  }

  function refresh() {
    updatePriceDisplay(parseInt(ui.fQty?.value, 10) || 1);
  }

  // رسوم التخصيص وعدد القطع المصممة وسعر التوصيل تصل عبر عقد الأحداث
  onCatalogEvent(CatalogEvents.DESIGN_SURCHARGE, ({ amount, breakdown }) => {
    state.designSurcharge = Math.max(0, Math.round(amount || 0));
    state.designBreakdown = breakdown || { text: null, image: null };
    refresh();
  });
  onCatalogEvent(CatalogEvents.ITEMS_DESIGN_CHANGED, ({ designedPieces }) => {
    state.designedPieces = Math.max(1, Math.trunc(designedPieces) || 1);
    refresh();
  });
  onCatalogEvent(CatalogEvents.DELIVERY_PRICE_CHANGED, ({ deliveryPrice }) => {
    state.deliveryPrice = deliveryPrice === null || deliveryPrice === undefined
      ? null
      : Math.max(0, Math.round(deliveryPrice));
    refresh();
  });

  return { updatePriceDisplay, getPriceQuote };
}
