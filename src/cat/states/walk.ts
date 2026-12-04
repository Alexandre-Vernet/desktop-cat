import { between } from "../../engine/random";
import type { CatState } from "./types";

/** Vitesse de marche, en pixels logiques / s. */
export const WALK_SPEED = 60;

/** Marche le long du sol, demi-tour aux bords de l'écran. */
export const Walk: CatState = {
  name: "walk",
  animation: "walk",
  loop: true,
  interruptible: true,
  enter: (cat) => {
    cat.timer = between(cat.rng, 3, 9);
    if (cat.rng() < 0.5) cat.dir = cat.dir === 1 ? -1 : 1;
  },
  update: (cat, dt) => {
    cat.x += cat.dir * WALK_SPEED * cat.unit * dt;
    const { min, max } = cat.world.bounds(cat.x, cat.y);
    if (cat.x <= min) { cat.x = min; cat.dir = 1; }
    if (cat.x >= max) { cat.x = max; cat.dir = -1; }
    return cat.timer <= 0 ? cat.brain(cat) : null;
  },
};
