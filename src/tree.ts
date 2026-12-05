// Fenêtre de l'arbre à chat, posée sur le bureau (derrière les autres fenêtres) : l'arbre, et son pompon
// qui se balance quand le chat le tape. La taille de la fenêtre est fixée par la fenêtre du chat.
import { listen } from "@tauri-apps/api/event";
import sheetUrl from "../assets/sprites/tree.png";
import sheetJson from "../assets/sprites/tree.json";
import { loadImage, parseAseprite, type AsepriteJson } from "./engine/sprite";
import { POMPON, TREE_H, TREE_W } from "./world/tree";

const canvas = document.getElementById("tree") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const rect = parseAseprite(sheetJson as AsepriteJson).tree.rects[0];
const img = await loadImage(sheetUrl);

const YARN = { dark: "#962e54", main: "#de5478", light: "#faaac3", string: "#5a4636" };
const BALL = [".zzz.", "zyhyz", "zyyyz", "zyyzz", ".zzz."];

// Pendule amorti : angle (rad) et vitesse angulaire.
let angle = 0;
let speed = 0;
let swinging = false;
let last = 0;

const draw = () => {
  const dpr = window.devicePixelRatio;
  const w = Math.round(window.innerWidth * dpr);
  const h = Math.round(window.innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  }
  const px = w / TREE_W;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, TREE_W * px, TREE_H * px);

  // La ficelle, pixel par pixel, puis la pelote du pompon au bout.
  const bx = POMPON.x + Math.sin(angle) * POMPON.len;
  const by = POMPON.pivotY + Math.cos(angle) * POMPON.len;
  ctx.fillStyle = YARN.string;
  for (let i = 0; i <= POMPON.len - POMPON.r; i++) {
    const t = i / POMPON.len;
    const x = Math.round(POMPON.x + (bx - POMPON.x) * t);
    const y = Math.round(POMPON.pivotY + (by - POMPON.pivotY) * t);
    ctx.fillRect(x * px, y * px, px, px);
  }
  const colors: Record<string, string> = { z: YARN.dark, y: YARN.main, h: YARN.light };
  BALL.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c === ".") return;
      ctx.fillStyle = colors[c];
      ctx.fillRect((Math.round(bx) - 2 + i) * px, (Math.round(by) - 2 + j) * px, px, px);
    }),
  );
};

const swing = (now: number) => {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  speed += (-28 * Math.sin(angle) - 1.6 * speed) * dt;
  angle += speed * dt;
  draw();
  if (Math.abs(angle) < 0.01 && Math.abs(speed) < 0.02) {
    angle = speed = 0;
    swinging = false;
    draw();
    return;
  }
  requestAnimationFrame(swing);
};

draw();
window.addEventListener("resize", draw);
document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });
await listen("tree:draw", draw);
// Le chat tape le pompon (de la gauche vers la droite).
await listen("tree:swat", () => {
  speed += 2.2 + Math.random();
  if (!swinging) {
    swinging = true;
    last = performance.now();
    requestAnimationFrame(swing);
  }
});
