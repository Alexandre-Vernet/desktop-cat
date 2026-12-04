import { Angry } from "./angry";
import { Basket } from "./basket";
import { Dragged } from "./dragged";
import { Eat } from "./eat";
import { Fall } from "./fall";
import { GoBasket } from "./goBasket";
import { GoEat } from "./goEat";
import { Groom } from "./groom";
import { Idle } from "./idle";
import { Land } from "./land";
import { LieDown } from "./lieDown";
import { Look } from "./look";
import { Meow } from "./meow";
import { Petted } from "./petted";
import { Run } from "./run";
import { Sleep } from "./sleep";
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
};

/** États où le chat est posé au sol. */
export const GROUNDED: ReadonlySet<StateName> = new Set<StateName>([
  "idle", "walk", "lie_down", "sleep", "wake_up", "petted", "land",
  "groom", "run", "look", "meow", "angry", "go_eat", "eat", "go_basket", "basket",
]);

/** États « disponibles » : le chat peut les quitter pour regarder le curseur ou aller manger. */
export const IDLE_LIKE: ReadonlySet<StateName> = new Set<StateName>(["idle", "walk", "groom", "look"]);
