import { airStep } from "../motion";
import type { CatState } from "./types";

/** Bond vers le point laser ou la pelote. */
export const Pounce: CatState = {
  name: "pounce",
  animation: "jump",
  loop: true,
  interruptible: false,
  update: (cat, dt) => (airStep(cat, dt) ? (cat.chase ? "chase" : "land") : null),
};
