// Souris sur le chat : clic = caresse, double-clic, appui + mouvement > 4 px = drag, clic droit = menu.

const DRAG_THRESHOLD = 4;
const DOUBLE_CLICK_MS = 350;

export interface InputHandlers {
  onPet(): void;
  onDoubleClick(): void;
  onDragStart(): void;
  onDragEnd(): void;
  onContextMenu(): void;
}

export function attachInput(el: HTMLElement, h: InputHandlers) {
  let down: { x: number; y: number; dragging: boolean } | null = null;
  let lastClick = 0;

  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    down = { x: e.screenX, y: e.screenY, dragging: false };
  });

  el.addEventListener("pointermove", (e) => {
    if (!down || down.dragging) return;
    if (Math.hypot(e.screenX - down.x, e.screenY - down.y) > DRAG_THRESHOLD) {
      down.dragging = true;
      el.style.cursor = "grabbing";
      h.onDragStart();
    }
  });

  const end = () => {
    if (!down) return;
    if (down.dragging) h.onDragEnd();
    else {
      const now = performance.now();
      if (now - lastClick < DOUBLE_CLICK_MS) {
        lastClick = 0;
        h.onDoubleClick();
      } else {
        lastClick = now;
        h.onPet();
      }
    }
    down = null;
    el.style.cursor = "grab";
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);

  el.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    h.onContextMenu();
  });

  return { get pressed() { return down !== null; } };
}
