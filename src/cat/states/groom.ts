import { between } from "../../engine/random";
import type { CatState } from "./types";

/** Fait sa toilette : se lèche la patte. */
export const Groom: CatState = {
  name: "groom",
  animation: "groom",
  loop: true,
  interruptible: true,
  enter: (cat) => { cat.timer = between(cat.rng, 4, 9); },
  update: (cat) => (cat.timer <= 0 ? cat.brain(cat) : null),
};
