import { GRAVITY } from "../../engine/physics";
import { NEED_EVENTS } from "../needs";
import { blockedAtEdge, moveToward } from "../motion";
import { RUN_SPEED } from "./run";
import type { CatState } from "./types";

/** Hauteur maximale d'un bond (px logiques). */
const POUNCE_MAX = 380;
const POUNCE_COOLDOWN = 1.2;

/** Mode jeu : poursuit le point laser (le curseur). */
export const Chase: CatState = {
  name: "chase",
  animation: "run",
  loop: true,
  interruptible: true,
  update: (cat, dt) => {
    const play = cat.chase;
    if (!play) return "idle";
    if (cat.clock >= play.until || cat.needs.energy < 0.15) {
      cat.stopPlay();
      return "idle";
    }
    const c = cat.ctx.cursor;
    if (!c) return null;

    const u = cat.unit;
    const cx = cat.x + cat.world.winW / 2;
    const feet = cat.y + cat.world.winH;

    if (Math.abs(c.x - cx) > 14 * u) {
      if (cat.anim.tag !== "run") cat.anim.play("run");
      const r = moveToward(cat, c.x - cat.world.winW / 2, RUN_SPEED * 1.2 * u, dt, c.y > feet + 20 * u);
      if (r === "blocked") return blockedAtEdge(cat);
      return r === "dropped" ? "fall" : null;
    }

    // Juste sous le point : il le fixe… et bondit s'il est à portée.
    cat.anim.play("look_up", false);
    const h = feet - c.y;
    if (h > 30 * u && h < POUNCE_MAX * u && cat.clock >= play.nextPounce) {
      play.nextPounce = cat.clock + POUNCE_COOLDOWN;
      cat.vx = 0;
      cat.vy = -Math.sqrt(2 * GRAVITY * u * (h + 10 * u));
      cat.surface = null;
      NEED_EVENTS.played(cat.needs, 0.02);
      return "pounce";
    }
    return null;
  },
};
