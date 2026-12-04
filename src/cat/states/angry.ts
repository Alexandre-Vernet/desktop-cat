import type { CatState } from "./types";

/** Trop caressé : coup de patte ! */
export const Angry: CatState = {
  name: "angry",
  animation: "angry_swipe",
  loop: false,
  interruptible: false,
  update: (cat) => (cat.anim.done ? "idle" : null),
};
