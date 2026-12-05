// Fenêtre de la pelote : l'affiche (en la faisant tourner selon ses déplacements)
// et signale à la fenêtre du chat quand on l'attrape / la lâche. La physique vit côté chat.
import { emitTo, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import sheetUrl from "../assets/sprites/toy.png";
import sheetJson from "../assets/sprites/toy.json";
import { loadImage, parseAseprite, type AsepriteJson } from "./engine/sprite";

const canvas = document.getElementById("toy") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const frames = parseAseprite(sheetJson as AsepriteJson).roll.rects;
const img = await loadImage(sheetUrl);
const win = getCurrentWindow();

let angle = 0;
let lastX: number | null = null;

const draw = () => {
  const dpr = window.devicePixelRatio;
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  const quarter = ((Math.round(angle / (Math.PI / 2)) % 4) + 4) % 4;
  const r = frames[quarter];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height);
};
draw();
window.addEventListener("resize", draw);
// Une fenêtre transparente dessinée pendant qu'elle était cachée peut réapparaître vide :
// la fenêtre du chat redemande un dessin juste après l'avoir affichée.
document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });
await listen("toy:draw", draw);

// Elle roule : l'angle suit le déplacement horizontal (distance / rayon).
await win.onMoved(({ payload }) => {
  if (lastX !== null) {
    const radius = canvas.width / 2;
    const prev = Math.round(angle / (Math.PI / 2));
    angle += (payload.x - lastX) / radius;
    if (Math.round(angle / (Math.PI / 2)) !== prev) draw();
  }
  lastX = payload.x;
});

canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  void emitTo("cat", "toy:grab");
});
const release = () => void emitTo("cat", "toy:release");
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
