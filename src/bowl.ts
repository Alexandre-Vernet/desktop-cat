// Fenêtre de la gamelle : affiche la gamelle pleine ou vide, pilotée par la fenêtre du chat.
// Le dessin remplit la fenêtre : sa taille est fixée par la fenêtre du chat (réglage « Taille »).
import { listen } from "@tauri-apps/api/event";
import sheetUrl from "../assets/sprites/bowl.png";
import sheetJson from "../assets/sprites/bowl.json";
import { loadImage, parseAseprite, type AsepriteJson } from "./engine/sprite";

export interface BowlState { full: boolean }

const canvas = document.getElementById("bowl") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const anims = parseAseprite(sheetJson as AsepriteJson);
const img = await loadImage(sheetUrl);
let full = true;

const draw = () => {
  const dpr = window.devicePixelRatio;
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  const r = anims[full ? "full" : "empty"].rects[0];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height);
};
draw();
window.addEventListener("resize", draw);
// Même précaution que la pelote : redessiner quand la fenêtre redevient visible.
document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });
await listen<BowlState>("bowl:state", (e) => {
  full = e.payload.full;
  draw();
});
