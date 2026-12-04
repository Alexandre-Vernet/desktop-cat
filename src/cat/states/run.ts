import { between } from "../../engine/random";
import type { CatState } from "./types";

export const RUN_SPEED = 220;

/** Zoomies : court soudainement dans tous les sens, puis s'assoit comme si de rien n'était. */
export const Run: CatState = {
  name: "run",
  animation: "run",
  loop: true,
  interruptible: true,
  enter: (cat) => {
    cat.timer = between(cat.rng, 2.5, 5);
    if (cat.rng() < 0.5) cat.dir = cat.dir === 1 ? -1 : 1;
  },
  update: (cat, dt) => {
    if (cat.rng() < 0.4 * dt) cat.dir = cat.dir === 1 ? -1 : 1; // demi-tours imprévisibles
    cat.x += cat.dir * RUN_SPEED * cat.unit * dt;
    const { min, max } = cat.world.walkBounds(cat.surface, cat.x, cat.y);
    if (cat.x <= min) { cat.x = min; cat.dir = 1; }
    if (cat.x >= max) { cat.x = max; cat.dir = -1; }
    return cat.timer <= 0 ? "idle" : null;
  },
};
