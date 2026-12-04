import type { CatState } from "./types";

/** Transition assis → couché, puis s'endort. */
export const LieDown: CatState = {
  name: "lie_down",
  animation: "lie_down",
  loop: false,
  interruptible: true,
  update: (cat) => (cat.anim.done ? "sleep" : null),
};
