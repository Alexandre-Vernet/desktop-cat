import { between, type Rng } from "../engine/random";
import { Animator, type AnimationSet } from "../engine/sprite";
import type { World } from "../world/screens";
import { utilityBrain, type Brain } from "./brain";
import { defaultNeeds, NEED_EVENTS, tickNeeds, type Needs } from "./needs";
import { GROUNDED, IDLE_LIKE, STATES, type CatState, type StateName } from "./states";

/** Durée d'affichage du cœur après une caresse (s). */
export const HEART_DURATION = 1.2;
/** Caresses dans cette fenêtre (s) au-delà desquelles il s'énerve. */
const PET_WINDOW = 8;
const PET_LIMIT = 5;
/** Distance (px logiques) à laquelle le curseur attire son regard. */
const LOOK_RADIUS = 250;

/** Ce que le chat sait du monde extérieur (rempli par main.ts). */
export interface CatContext {
  cursor: { x: number; y: number } | null;
  /** Secondes sans clavier/souris. */
  userIdle: number;
  /** Heure locale, 0–23. */
  hour: number;
}

export type CatEvent = "ate";

export class Cat {
  /** Position de la fenêtre, en pixels physiques de l'écran virtuel. */
  x = 0;
  y = 0;
  vy = 0;
  dir: 1 | -1 = 1;
  state: CatState = STATES.idle;
  /** Compte à rebours libre pour l'état courant (s). */
  timer = 0;
  /** Secondes depuis la dernière caresse, -1 = pas de cœur affiché. */
  heart = -1;
  /** Gamelle posée (centre x, pixels physiques), ou null. */
  food: { x: number } | null = null;
  /** Mode panier « ne pas déranger » : fin (horloge interne, s), ou null. */
  basket: { until: number; side: -1 | 1; speed: number } | null = null;
  needs: Needs = defaultNeeds();
  ctx: CatContext = { cursor: null, userIdle: 0, hour: 12 };
  readonly anim: Animator;

  onStateChange?: (from: StateName, to: StateName) => void;
  onEvent?: (e: CatEvent) => void;

  /** Horloge interne (s). */
  private clock = 0;
  private petTimes: number[] = [];
  private nextLookAt = 0;

  constructor(
    public world: World,
    anims: AnimationSet,
    public rng: Rng,
    /** Échelle DPI : multiplie les vitesses exprimées en pixels logiques. */
    public unit = 1,
    public brain: Brain = utilityBrain,
  ) {
    this.anim = new Animator(anims);
  }

  spawn(x: number, state: StateName = "idle") {
    this.x = x;
    this.y = this.world.floorY(x, this.world.areaAt(x, 0).y);
    this.go(state);
  }

  go(name: StateName) {
    const from = this.state.name;
    this.state.exit?.(this);
    this.state = STATES[name];
    this.anim.play(this.state.animation, this.state.loop);
    this.state.enter?.(this);
    this.onStateChange?.(from, name);
  }

  update(dt: number) {
    this.clock += dt;
    this.anim.update(dt * 1000);
    this.timer -= dt;
    if (this.basket && this.clock >= this.basket.until) this.basket = null;
    if (this.heart >= 0) this.heart = this.heart + dt > HEART_DURATION ? -1 : this.heart + dt;
    tickNeeds(this.needs, this.state.name, dt);

    const next = this.state.update(this, dt);
    if (next) this.go(next);
    else this.react();

    // Garde-fou : un chat « au sol » est toujours sur le sol (écran changé, barre des tâches déplacée…).
    if (GROUNDED.has(this.state.name)) {
      const { min, max } = this.world.bounds(this.x, this.y);
      this.x = Math.min(Math.max(this.x, min), max);
      this.y = this.world.floorY(this.x, this.y);
    }
  }

  /** Réactions immédiates aux stimuli, quand il est disponible. */
  private react() {
    if (!IDLE_LIKE.has(this.state.name)) return;
    if (this.food) return this.go("go_eat");
    if (this.basket) return this.go("go_basket");

    const c = this.ctx.cursor;
    if (c && this.state.name !== "look" && this.clock >= this.nextLookAt) {
      const cx = this.x + this.world.winW / 2;
      const dx = Math.abs(c.x - cx);
      const near = dx < LOOK_RADIUS * this.unit && c.y > this.y - 150 * this.unit && c.y < this.y + this.world.winH;
      const onTop = dx < 40 * this.unit && c.y > this.y + this.world.winH / 2;
      if (near && !onTop) {
        this.nextLookAt = this.clock + between(this.rng, 20, 60);
        this.go("look");
      }
    }
  }

  // --- Interactions -------------------------------------------------------------

  pet() {
    if (this.state.name === "basket") {
      // Dans son panier, il apprécie sans se réveiller.
      NEED_EVENTS.petted(this.needs);
      this.heart = 0;
      return;
    }
    if (this.state.name === "sleep" || this.state.name === "lie_down") return this.go("wake_up");
    if (!this.state.interruptible) return;

    this.petTimes = this.petTimes.filter((t) => this.clock - t < PET_WINDOW);
    this.petTimes.push(this.clock);
    if (this.petTimes.length >= PET_LIMIT) {
      this.petTimes = [];
      NEED_EVENTS.annoyed(this.needs);
      return this.go("angry");
    }
    NEED_EVENTS.petted(this.needs);
    this.go("petted");
    this.heart = 0;
  }

  meow() {
    if (this.state.interruptible && this.state.name !== "sleep") this.go("meow");
  }

  /** Une gamelle apparaît en `x` (centre, pixels physiques). */
  feed(x: number) {
    this.food = { x };
    this.basket = null;
    if (this.state.name === "sleep" || this.state.name === "lie_down") this.go("wake_up");
    else if (this.state.interruptible && this.state.name !== "dragged") this.go("go_eat");
  }

  /** Va dormir dans son panier pendant `seconds` (mode « ne pas déranger »). */
  rest(seconds: number) {
    // Le coin le plus proche (gauche ou droit) de l'écran où il se trouve.
    const area = this.world.areaOf(this.x, this.y);
    const side = this.x + this.world.winW / 2 < area.x + area.width / 2 ? -1 : 1;
    this.basket = { until: this.clock + seconds, side, speed: 0 };
    if (this.state.interruptible || this.state.name === "wake_up") this.go("go_basket");
  }

  stopRest() {
    this.basket = null;
  }

  get resting() {
    return this.basket !== null;
  }

  finishMeal() {
    this.food = null;
    NEED_EVENTS.ate(this.needs);
    this.onEvent?.("ate");
  }

  startDrag() {
    if (this.state.name !== "dragged") this.go("dragged");
  }

  dragTo(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  release() {
    if (this.state.name === "dragged") this.go("fall");
  }

  get sleeping() {
    return this.state.name === "sleep" || this.state.name === "basket";
  }
}
