import type { CatState } from "./types";

/** Bâille, s'étire, se rassoit. */
export const WakeUp: CatState = {
  name: "wake_up",
  animation: "wake_up",
  loop: false,
  interruptible: false,
  update: (cat) => (cat.anim.done ? "idle" : null),
};
