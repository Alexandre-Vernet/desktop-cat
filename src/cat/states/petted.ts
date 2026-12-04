import type { CatState } from "./types";

export const PETTED_DURATION = 2.5;

/** Ronronne, yeux fermés, petit cœur. */
export const Petted: CatState = {
  name: "petted",
  animation: "petted",
  loop: true,
  interruptible: true,
  enter: (cat) => {
    cat.timer = PETTED_DURATION;
    cat.heart = 0;
  },
  update: (cat) => (cat.timer <= 0 ? "idle" : null),
};
