// Effets dessinés en surimpression du chat : cœur après une caresse, « Zzz » quand il dort.
import { HEART_DURATION, type Cat } from "./cat/Cat";

const HEART = [".rr.rr.", "rrrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."];

export function drawEffects(ctx: CanvasRenderingContext2D, px: number, cat: Cat) {
  const W = ctx.canvas.width / px; // largeur en pixels du sprite (32)
  const mirror = (x: number, w: number) => (cat.dir === -1 ? W - x - w : x);

  if (cat.heart >= 0) {
    const t = cat.heart / HEART_DURATION;
    const x0 = mirror(22, 7);
    const y0 = Math.round(9 - t * 6);
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    ctx.fillStyle = "#e2464f";
    HEART.forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c === "r") ctx.fillRect((x0 + i) * px, (y0 + j) * px, px, px);
      }),
    );
    ctx.restore();
  }

  if (cat.sleeping) {
    const phase = (performance.now() / 700) % 3;
    ctx.save();
    ctx.fillStyle = "#7d8fe0";
    ctx.font = `bold ${px * 5}px monospace`;
    ctx.globalAlpha = 0.9;
    const z = "z".repeat(1 + Math.floor(phase));
    ctx.fillText(z, mirror(20, 8) * px, (17 - phase) * px);
    ctx.restore();
  }
}
