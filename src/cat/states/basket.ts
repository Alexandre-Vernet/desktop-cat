import type { CatState } from "./types";

/** Mode « ne pas déranger » : il dort dans son panier, sans bouger ni réagir. */
export const Basket: CatState = {
  name: "basket",
  animation: "sleep",
  loop: true,
  interruptible: false,
  update: (cat) => (cat.basket ? null : "wake_up"),
};
