import type { Cat } from "../Cat";
import { RUN_SPEED } from "./run";
import type { CatState } from "./types";

/** Colonne (en pixels du sprite) du museau dans l'animation « eat », chat tourné vers la droite. */
export const MUZZLE_X = 24;
const CELL = 32;

/** Position de fenêtre où le museau du chat est au-dessus de la gamelle. */
export function eatingSpot(cat: Cat, bowlCenter: number): { x: number; dir: 1 | -1 } {
  const px = cat.world.px;
  const dir = bowlCenter >= cat.x + cat.world.winW / 2 ? 1 : -1;
  const x = dir === 1 ? bowlCenter - MUZZLE_X * px : bowlCenter - (CELL - MUZZLE_X) * px;
  const { min, max } = cat.world.bounds(cat.x, cat.y);
  return { x: Math.min(Math.max(x, min), max), dir };
}

/** Court vers la gamelle. */
export const GoEat: CatState = {
  name: "go_eat",
  animation: "run",
  loop: true,
  interruptible: true,
  update: (cat, dt) => {
    if (!cat.food) return "idle";
    const spot = eatingSpot(cat, cat.food.x);
    const step = RUN_SPEED * cat.unit * dt;
    const dx = spot.x - cat.x;
    if (Math.abs(dx) <= step) {
      cat.x = spot.x;
      cat.dir = spot.dir;
      return "eat";
    }
    cat.dir = dx > 0 ? 1 : -1;
    cat.x += cat.dir * step;
    return null;
  },
};
