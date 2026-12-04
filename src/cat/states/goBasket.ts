import { RUN_SPEED } from "./run";
import type { Cat } from "../Cat";
import type { CatState } from "./types";

/** Durée maximale du trajet jusqu'au panier (s), même sur un écran ultra-large. */
const MAX_TRIP = 8;

const target = (cat: Cat) => {
  const { min, max } = cat.world.bounds(cat.x, cat.y);
  return cat.basket?.side === -1 ? min : max;
};

/** Court jusqu'à son panier, dans le coin le plus proche de l'écran. */
export const GoBasket: CatState = {
  name: "go_basket",
  animation: "run",
  loop: true,
  interruptible: true,
  enter: (cat) => {
    if (cat.basket) cat.basket.speed = Math.max(RUN_SPEED * cat.unit, Math.abs(target(cat) - cat.x) / MAX_TRIP);
  },
  update: (cat, dt) => {
    if (!cat.basket) return "idle";
    const dx = target(cat) - cat.x;
    const step = cat.basket.speed * dt;
    if (Math.abs(dx) <= step) {
      cat.x += dx;
      return "basket";
    }
    cat.dir = dx > 0 ? 1 : -1;
    cat.x += cat.dir * step;
    return null;
  },
};
