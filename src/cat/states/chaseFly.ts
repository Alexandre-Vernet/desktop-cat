import { GRAVITY } from "../../engine/physics";
import { between } from "../../engine/random";
import { NEED_EVENTS } from "../needs";
import { blockedAtEdge, moveToward } from "../motion";
import { RUN_SPEED } from "./run";
import type { CatState } from "./types";

const POUNCE_MAX = 380;

/** Le papillon passe : il le suit, le fixe, et bondit dès qu'il est à portée (sans jamais l'attraper). */
export const ChaseFly: CatState = {
  name: "chase_fly",
  animation: "run",
  loop: true,
  interruptible: true,
  enter: (cat) => {
    if (cat.clock >= cat.flyChaseUntil) cat.flyChaseUntil = cat.clock + between(cat.rng, 15, 35);
  },
  update: (cat, dt) => {
    const f = cat.world.butterfly;
    if (!f || f.mode !== "visit" || cat.needs.energy < 0.15 || cat.clock >= cat.flyChaseUntil) {
      cat.loseInterestInFly();
      return "idle";
    }
    const u = cat.unit;
    const cx = cat.x + cat.world.winW / 2;
    const feet = cat.y + cat.world.winH;

    if (Math.abs(f.x - cx) > 20 * u) {
      if (cat.anim.tag !== "run") cat.anim.play("run");
      const r = moveToward(cat, f.x - cat.world.winW / 2, RUN_SPEED * 0.9 * u, dt, f.y > feet);
      if (r === "blocked") return blockedAtEdge(cat);
      return r === "dropped" ? "fall" : null;
    }

    cat.dir = f.x >= cx ? 1 : -1;
    if (cat.anim.tag !== "look_up") cat.anim.play("look_up", false);
    const h = feet - f.y;
    if (h > 30 * u && h < POUNCE_MAX * u && cat.clock >= cat.nextPounceAt) {
      cat.nextPounceAt = cat.clock + between(cat.rng, 1, 2.2);
      cat.vx = 0;
      cat.vy = -Math.sqrt(2 * GRAVITY * u * (h + 10 * u));
      cat.surface = null;
      NEED_EVENTS.played(cat.needs, 0.03);
      return "pounce";
    }
    return null;
  },
};
