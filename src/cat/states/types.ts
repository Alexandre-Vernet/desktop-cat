import type { Cat } from "../Cat";

export type StateName =
  | "idle" | "walk" | "lie_down" | "sleep" | "wake_up"
  | "petted" | "dragged" | "fall" | "land"
  | "groom" | "run" | "look" | "meow" | "angry" | "go_eat" | "eat"
  | "go_basket" | "basket"
  | "go_tree" | "go_scratch" | "go_pompon" | "tree_up" | "tree_down" | "scratch" | "pompon" | "watch"
  | "chase_fly"
  | "go_climb" | "climb" | "chase" | "pounce"
  | "chase_ball" | "swat";

export interface CatState {
  name: StateName;
  /** Tag de l'animation dans la spritesheet. */
  animation: string;
  loop: boolean;
  /** false = une interaction (caresse, drag) ne peut pas l'interrompre. */
  interruptible: boolean;
  enter?(cat: Cat): void;
  /** Renvoie le prochain état, ou null pour rester. */
  update(cat: Cat, dt: number): StateName | null;
  exit?(cat: Cat): void;
}
