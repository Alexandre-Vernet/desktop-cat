import type { CatState } from "./types";

/** Atterrissage : se réceptionne, puis s'assoit. */
export const Land: CatState = {
  name: "land",
  animation: "land",
  loop: false,
  interruptible: false,
  update: (cat) => (cat.anim.done ? "idle" : null),
};
