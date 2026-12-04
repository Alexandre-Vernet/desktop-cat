import { GRAVITY } from "../../engine/physics";
import { between } from "../../engine/random";
import { moveToward } from "../motion";
import { RUN_SPEED } from "./run";
import type { CatState } from "./types";

/** Distance (en pixels du sprite) entre le centre du chat et la pelote pour un coup de patte. */
export const PAW_REACH = 10;
/** Il abandonne si la pelote reste hors d'atteinte aussi longtemps (s). */
const PATIENCE = 10;
const POUNCE_MAX = 380;

/** Joue avec la pelote : la poursuit, se place à distance de patte, bondit si on la tient au-dessus de lui. */
export const ChaseBall: CatState = {
  name: "chase_ball",
  animation: "run",
  loop: true,
  interruptible: true,
  enter: (cat) => { cat.timer = PATIENCE; },
  update: (cat, dt) => {
    const b = cat.world.ball;
    if (!b || cat.needs.energy < 0.15 || cat.timer <= 0) {
      cat.loseInterestInBall();
      return "idle";
    }
    const u = cat.unit;
    const px = cat.world.px;
    const cx = cat.x + cat.world.winW / 2;
    const feet = cat.y + cat.world.winH;
    const side: 1 | -1 = b.x >= cx ? 1 : -1;
    const targetX = b.x - side * PAW_REACH * px - cat.world.winW / 2;

    // La pelote au-dessus de lui (tenue ou en l'air) : il bondit.
    const h = feet - b.bottom;
    if (Math.abs(b.x - cx) < PAW_REACH * px && h > 30 * u && h < POUNCE_MAX * u && cat.clock >= cat.nextPounceAt) {
      cat.nextPounceAt = cat.clock + between(cat.rng, 0.8, 1.6);
      cat.vx = 0;
      cat.vy = -Math.sqrt(2 * GRAVITY * u * (h + 10 * u));
      cat.surface = null;
      return "pounce";
    }

    if (Math.abs(targetX - cat.x) > 6 * u) {
      cat.anim.play("run");
      const r = moveToward(cat, targetX, RUN_SPEED * u, dt, b.bottom > feet + 20 * u);
      return r === "dropped" ? "fall" : null;
    }

    // À distance de patte : coup de patte si la pelote est à sa hauteur.
    cat.dir = side;
    if (Math.abs(b.bottom - feet) < 30 * u && !b.held) return "swat";
    cat.anim.play("look_up", false);
    return null;
  },
};
