import type { CatState } from "./types";

export const EAT_DURATION = 6;

/** La tête dans la gamelle. */
export const Eat: CatState = {
  name: "eat",
  animation: "eat",
  loop: true,
  interruptible: false,
  enter: (cat) => { cat.timer = EAT_DURATION; },
  update: (cat) => {
    if (!cat.food) return "idle";
    if (cat.timer > 0) return null;
    cat.finishMeal();
    return "groom"; // toilette après le repas, évidemment
  },
};
