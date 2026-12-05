import { between } from "../../engine/random";
import { hopOff } from "../motion";
import type { CatState } from "./types";

/** Vitesse de marche, en pixels logiques / s. */
export const WALK_SPEED = 60;
/** Probabilité de sauter en bas en arrivant au bord d'une fenêtre (sinon demi-tour). */
const HOP_DOWN_CHANCE = 0.35;

/** Marche le long de sa surface ; demi-tour au bord (ou petit saut en bas d'une fenêtre). */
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
    const { min, max } = cat.world.walkBounds(cat.surface, cat.x, cat.y);
    if (cat.x <= min || cat.x >= max) {
      cat.x = Math.min(Math.max(cat.x, min), max);
      if (cat.surface && cat.surface.kind !== "floor" && cat.rng() < HOP_DOWN_CHANCE) {
        hopOff(cat);
        return "fall";
      }
      cat.dir = cat.x <= min ? 1 : -1;
    }
    return cat.timer <= 0 ? cat.brain(cat) : null;
  },
};
