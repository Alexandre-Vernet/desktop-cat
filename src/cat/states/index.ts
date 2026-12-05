import { Angry } from "./angry";
import { Basket } from "./basket";
import { Chase } from "./chase";
import { ChaseBall } from "./chaseBall";
import { ChaseFly } from "./chaseFly";
import { Climb } from "./climb";
import { Dragged } from "./dragged";
import { Eat } from "./eat";
import { Fall } from "./fall";
import { GoBasket } from "./goBasket";
import { GoClimb } from "./goClimb";
import { GoEat } from "./goEat";
import { Groom } from "./groom";
import { Idle } from "./idle";
import { Land } from "./land";
import { LieDown } from "./lieDown";
import { Look } from "./look";
import { Meow } from "./meow";
import { Petted } from "./petted";
import { Pounce } from "./pounce";
import { Run } from "./run";
import { Sleep } from "./sleep";
import { Swat } from "./swat";
import { GoPompon, GoScratch, GoTree, Pompon, Scratch, TreeDown, TreeUp, Watch } from "./tree";
import type { CatState, StateName } from "./types";
import { WakeUp } from "./wakeUp";
import { Walk } from "./walk";

export type { CatState, StateName } from "./types";

export const STATES: Record<StateName, CatState> = {
  idle: Idle,
  walk: Walk,
  lie_down: LieDown,
  sleep: Sleep,
  wake_up: WakeUp,
  petted: Petted,
  dragged: Dragged,
  fall: Fall,
  land: Land,
  groom: Groom,
  run: Run,
  look: Look,
  meow: Meow,
  angry: Angry,
  go_eat: GoEat,
  eat: Eat,
  go_basket: GoBasket,
  basket: Basket,
  go_climb: GoClimb,
  climb: Climb,
  chase: Chase,
  pounce: Pounce,
  chase_ball: ChaseBall,
  swat: Swat,
  go_tree: GoTree,
  go_scratch: GoScratch,
  go_pompon: GoPompon,
  tree_up: TreeUp,
  tree_down: TreeDown,
  scratch: Scratch,
  pompon: Pompon,
  watch: Watch,
  chase_fly: ChaseFly,
};

/** États où le chat est posé au sol. */
export const GROUNDED: ReadonlySet<StateName> = new Set<StateName>([
  "idle", "walk", "lie_down", "sleep", "wake_up", "petted", "land",
  "groom", "run", "look", "meow", "angry", "go_eat", "eat", "go_basket", "basket", "go_climb", "chase", "chase_ball", "swat",
  "go_tree", "go_scratch", "go_pompon", "scratch", "pompon", "watch", "chase_fly",
]);

/** États « disponibles » : le chat peut les quitter pour regarder le curseur ou aller manger. */
export const IDLE_LIKE: ReadonlySet<StateName> = new Set<StateName>(["idle", "walk", "groom", "look", "watch"]);
