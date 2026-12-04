import { moveToward } from "../motion";
import { WALK_SPEED } from "./walk";
import type { CatState } from "./types";

/** Va au pied d'une fenêtre pour l'escalader. */
export const GoClimb: CatState = {
  name: "go_climb",
  animation: "walk",
  loop: true,
  interruptible: true,
  enter: (cat) => {
    cat.pickClimb();
    cat.timer = 20; // abandonne si c'est trop long
  },
  update: (cat, dt) => {
    const c = cat.climbing;
    if (!c || cat.timer <= 0 || !cat.world.surfaceById(c.surfaceId)) {
      cat.climbing = null;
      return "idle";
    }
    const baseX = c.side === 1 ? c.edgeX - cat.world.winW : c.edgeX;
    const r = moveToward(cat, baseX, WALK_SPEED * 1.5 * cat.unit, dt, false);
    if (r === "blocked") {
      cat.climbing = null;
      return "idle";
    }
    return r === "arrived" ? "climb" : null;
  },
};
