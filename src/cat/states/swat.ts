import { between } from "../../engine/random";
import { NEED_EVENTS } from "../needs";
import type { CatState } from "./types";

/** Coup de patte dans la pelote. */
export const Swat: CatState = {
  name: "swat",
  animation: "swat",
  loop: false,
  interruptible: true,
  enter: (cat) => {
    const b = cat.world.ball;
    if (!b) return;
    const u = cat.unit;
    b.kick(cat.dir * between(cat.rng, 350, 750) * u, -between(cat.rng, 120, 480) * u);
    NEED_EVENTS.played(cat.needs, 0.05);
    cat.onEvent?.("swat");
  },
  update: (cat) => {
    if (!cat.anim.done) return null;
    // De temps en temps, il en a assez.
    if (cat.rng() < 0.15) {
      cat.loseInterestInBall();
      return "idle";
    }
    return "chase_ball";
  },
};
