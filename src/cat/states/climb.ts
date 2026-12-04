import { SUPPORT_TOL } from "../../world/screens";
import type { CatState } from "./types";

export const CLIMB_SPEED = 140;
/** Ligne du sprite « climb » où se trouve le haut de la tête. */
const HEAD_ROW = 4;

/** Escalade le côté d'une fenêtre, puis se hisse sur son bord supérieur. */
export const Climb: CatState = {
  name: "climb",
  animation: "climb",
  loop: true,
  interruptible: false,
  enter: (cat) => {
    if (cat.climbing) cat.dir = cat.climbing.side;
    cat.surface = null;
  },
  update: (cat, dt) => {
    const c = cat.climbing;
    const s = c && cat.world.surfaceById(c.surfaceId);
    // La fenêtre a bougé ou disparu : il lâche prise.
    if (!c || !s || Math.abs(s.top - c.top) > SUPPORT_TOL) {
      cat.climbing = null;
      cat.vx = 0;
      cat.vy = 0;
      return "fall";
    }
    cat.y -= CLIMB_SPEED * cat.unit * dt;
    if (cat.y + HEAD_ROW * cat.world.px > s.top) return null;

    // Arrivé en haut : il se hisse sur le bord.
    const px = cat.world.px;
    const center = c.side === 1 ? s.x1 + 10 * px : s.x2 - 10 * px;
    cat.x = center - cat.world.winW / 2;
    cat.y = s.top - cat.world.winH;
    cat.surface = s;
    cat.climbing = null;
    return "idle";
  },
};
