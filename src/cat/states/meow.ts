import type { CatState } from "./types";

/** Miaule (double-clic, ou quand il a faim). */
export const Meow: CatState = {
  name: "meow",
  animation: "meow",
  loop: false,
  interruptible: true,
  update: (cat) => (cat.anim.done ? "idle" : null),
};
