import { fallStep } from "../../engine/physics";
import type { CatState } from "./types";

/** Chute libre jusqu'au sol de l'écran sous lui. */
export const Fall: CatState = {
  name: "fall",
  animation: "fall",
  loop: true,
  interruptible: false,
  enter: (cat) => { cat.vy = 0; },
  update: (cat, dt) => {
    const floor = cat.world.floorY(cat.x, cat.y);
    if (cat.y > floor) cat.y = floor; // lâché sous le sol (ex. sur la barre des tâches)
    return fallStep(cat, floor, dt, cat.unit) ? "land" : null;
  },
};
