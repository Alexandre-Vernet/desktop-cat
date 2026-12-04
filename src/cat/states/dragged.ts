import type { CatState } from "./types";

/** Tenu par la peau du cou : la position est imposée de l'extérieur (Cat.dragTo). */
export const Dragged: CatState = {
  name: "dragged",
  animation: "dragged",
  loop: true,
  interruptible: false,
  enter: (cat) => { cat.surface = null; },
  update: () => null,
};
