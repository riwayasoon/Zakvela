/* سحب طبقات الاستوديو (النص/الصورة) بـ Pointer Events: لمس وماوس معاً.
   الموضع نسبة 0..1 من مسرح التصميم، فيبقى صحيحاً عند تغيير حجم الشاشة. */

const clamp01 = n => Math.min(1, Math.max(0, n));

export function makeDraggable({ el, stage, getPos, setPos, onMove, onEnd }) {
  if (!el) return;
  let dragging = false;
  let dragStartX = 0, dragStartY = 0;
  let startPosX = 0, startPosY = 0;

  function onPointerDown(e) {
    dragging = true;
    el.classList.add('dragging');
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    const pos = getPos();
    startPosX = pos.x;
    startPosY = pos.y;
    el.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const rect = stage.getBoundingClientRect();
    const dx = (e.clientX - dragStartX) / rect.width;
    const dy = (e.clientY - dragStartY) / rect.height;
    setPos(clamp01(startPosX + dx), clamp01(startPosY + dy));
    onMove();
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    el.classList.remove('dragging');
    el.releasePointerCapture?.(e.pointerId);
    onEnd();
  }

  el.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
}
