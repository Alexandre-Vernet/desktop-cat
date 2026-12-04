import { between } from "../../engine/random";
import type { Cat } from "../Cat";
import type { CatState } from "./types";

const faceCursor = (cat: Cat) => {
  const c = cat.ctx.cursor;
  if (c) cat.dir = c.x >= cat.x + cat.world.winW / 2 ? 1 : -1;
};

/** Le curseur passe près de lui : il se tourne et lève la tête. */
export const Look: CatState = {
  name: "look",
  animation: "look_up",
  loop: false,
  interruptible: true,
  enter: (cat) => {
    cat.timer = between(cat.rng, 1.5, 3.5);
    faceCursor(cat);
  },
  update: (cat) => {
    faceCursor(cat);
    return cat.timer <= 0 ? cat.brain(cat) : null;
  },
};
