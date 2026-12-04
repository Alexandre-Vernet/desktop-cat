import { between } from "../../engine/random";
import { USER_AWAY_SECONDS } from "../brain";
import type { CatState } from "./types";

/** Enroulé, respiration lente. Dort tant qu'il est fatigué ou que l'utilisateur est absent. */
export const Sleep: CatState = {
  name: "sleep",
  animation: "sleep",
  loop: true,
  interruptible: true,
  enter: (cat) => { cat.timer = between(cat.rng, 40, 150); },
  update: (cat) => {
    if (cat.timer > 0) return null;
    if (cat.ctx.userIdle > USER_AWAY_SECONDS || cat.needs.energy < 0.5) {
      cat.timer = 30; // encore un peu…
      return null;
    }
    return "wake_up";
  },
};
