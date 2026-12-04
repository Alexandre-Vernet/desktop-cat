import { between } from "../../engine/random";
import type { CatState } from "./types";

/** Assis, regarde autour, cligne des yeux. */
export const Idle: CatState = {
  name: "idle",
  animation: "idle_sit",
  loop: true,
  interruptible: true,
  enter: (cat) => { cat.timer = between(cat.rng, 3, 8); },
  update: (cat) => (cat.timer <= 0 ? cat.brain(cat) : null),
};
