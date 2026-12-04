import { airStep } from "../motion";
import type { CatState } from "./types";

/** En l'air (lâché, lancé, tombé d'une fenêtre) jusqu'à la première surface en dessous. */
export const Fall: CatState = {
  name: "fall",
  animation: "fall",
  loop: true,
  interruptible: false,
  update: (cat, dt) => (airStep(cat, dt) ? (cat.chase ? "chase" : "land") : null),
};
