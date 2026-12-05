import { between, type Rng } from "../engine/random";
import { Animator, type AnimationSet } from "../engine/sprite";
import type { Surface, World } from "../world/screens";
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
/** Vitesse maximale d'un lancer (px logiques / s). */
const MAX_THROW = 2200;

/** Ce que le chat sait du monde extérieur (rempli par main.ts). */
export interface CatContext {
  cursor: { x: number; y: number } | null;
  /** Secondes sans clavier/souris. */
  userIdle: number;
  /** Heure locale, 0–23. */
  hour: number;
}

export type CatEvent = "ate" | "play_end" | "swat" | "pompon";

export class Cat {
  /** Position de la fenêtre, en pixels physiques de l'écran virtuel. */
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  dir: 1 | -1 = 1;
  state: CatState = STATES.idle;
  /** La surface sous ses pieds (sol d'un écran ou bord de fenêtre), null en l'air. */
  surface: Surface | null = null;
  /** Compte à rebours libre pour l'état courant (s). */
  timer = 0;
  /** Secondes depuis la dernière caresse, -1 = pas de cœur affiché. */
  heart = -1;
  /** Gamelle posée (centre x, pixels physiques), ou null. */
  food: { x: number } | null = null;
  /** Mode panier « ne pas déranger ». */
  basket: { until: number; side: -1 | 1; speed: number } | null = null;
  /** Mode jeu (laser). */
  chase: { until: number; nextPounce: number } | null = null;
  /** Escalade en cours : bord de fenêtre visé. */
  climbing: { surfaceId: string; edgeX: number; side: 1 | -1; top: number } | null = null;
  needs: Needs = defaultNeeds();
  ctx: CatContext = { cursor: null, userIdle: 0, hour: 12 };
  readonly anim: Animator;

  onStateChange?: (from: StateName, to: StateName) => void;
  onEvent?: (e: CatEvent) => void;

  /** Horloge interne (s). */
  clock = 0;
  private petTimes: number[] = [];
  private nextLookAt = 0;
  /** Pas d'intérêt pour la pelote avant cet instant (horloge interne). */
  private nextBallAt = 0;
  nextPounceAt = 0;
  /** Un saut vers un étage de l'arbre est en cours. */
  leaping = false;
  /** Poursuite du papillon : jusqu'à quand il insiste, et pas de nouvel intérêt avant nextFlyAt. */
  flyChaseUntil = 0;
  private nextFlyAt = 0;
  /** L'arbre s'est révélé inaccessible (autre écran…) : on n'y retourne pas avant cet instant. */
  private treeBlockedUntil = 0;
  /** Pendant l'accueil : il reste tranquille à côté de sa bulle. */
  calm = false;
  private lastDragAt = 0;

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
    this.surface = this.world.supportAt(x + this.world.winW / 2, this.y + this.world.winH);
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

    if (GROUNDED.has(this.state.name)) this.settle();
  }

  /**
   * Un chat posé doit être soutenu : on le recolle à sa surface, ou il tombe
   * si elle a disparu (fenêtre fermée, déplacée, minimisée…).
   */
  private settle() {
    const w = this.world;
    const cx = this.x + w.winW / 2;
    const feet = this.y + w.winH;
    const s = w.supportAt(cx, feet);
    if (s) {
      this.surface = s;
      this.y = s.top - w.winH;
      if (s.kind === "floor") {
        const { min, max } = w.bounds(this.x, this.y);
        this.x = Math.min(Math.max(this.x, min), max);
      }
      return;
    }
    // Plus rien sous ses pieds : il tombe s'il y a quelque chose plus bas…
    if (w.landing(cx, feet, Infinity)) {
      this.surface = null;
      this.vx = 0;
      this.vy = 0;
      this.go("fall");
      return;
    }
    // …sinon (écran changé, sol plus haut) on le repose sur le sol de son écran.
    const { min, max } = w.bounds(this.x, this.y);
    this.x = Math.min(Math.max(this.x, min), max);
    this.y = w.floorY(this.x, this.y);
    this.surface = w.supportAt(this.x + w.winW / 2, this.y + w.winH);
  }

  /** Réactions immédiates aux stimuli, quand il est disponible. */
  private react() {
    if (!IDLE_LIKE.has(this.state.name)) return;
    if (this.food) return this.go("go_eat");
    if (this.chase) return this.go("chase");
    if (this.ballCatchesEye()) return this.go("chase_ball");
    if (this.flyCatchesEye()) return this.go("chase_fly");
    if (this.basket) return this.go(this.restTarget());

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

  /** Une pelote qui bouge attire son attention (s'il est d'humeur). */
  private ballCatchesEye(): boolean {
    const b = this.world.ball;
    return this.ballAvailable && !!b?.moving && this.needs.energy > 0.25;
  }

  /** La pelote est sortie et il n'en est pas lassé. */
  get ballAvailable(): boolean {
    return !!this.world.ball && this.clock >= this.nextBallAt;
  }

  /** Il a assez joué avec la pelote pour un moment. */
  loseInterestInBall() {
    this.nextBallAt = this.clock + between(this.rng, 20, 60);
  }

  /** Le papillon passe et il n'en est pas lassé. */
  private flyCatchesEye(): boolean {
    const f = this.world.butterfly;
    return !!f && f.mode === "visit" && this.clock >= this.nextFlyAt && this.needs.energy > 0.25 && !this.calm;
  }

  loseInterestInFly() {
    this.nextFlyAt = this.clock + between(this.rng, 30, 90);
  }

  /** L'arbre est là, dégagé, et accessible. */
  get treeAvailable(): boolean {
    return this.world.treeFree && this.clock >= this.treeBlockedUntil;
  }

  treeUnreachable() {
    this.treeBlockedUntil = this.clock + 60;
  }

  /** Mode panier : son coin de repos est le lit en haut de l'arbre s'il y en a un, sinon le panier. */
  restTarget(): StateName {
    const levels = this.world.treeLevels;
    if (!levels.length || !this.treeAvailable) return "go_basket";
    if (this.surface?.id === levels[levels.length - 1].id) return "basket";
    if (this.surface?.kind === "tree") return "tree_up";
    return "go_tree";
  }

  /** Son humeur en quelques mots (infobulle, menu). */
  get moodText(): string {
    const n = this.needs;
    if (this.sleeping) return "dort";
    if (n.hunger > 0.7) return "a faim";
    if (n.energy < 0.25) return "est fatigué";
    if (n.boredom > 0.75) return "s'ennuie";
    if (n.mood > 0.7) return "est de bonne humeur";
    if (n.mood < 0.3) return "est grognon";
    return "va bien";
  }

  /** Choisit un bord de fenêtre à escalader (plutôt un proche). */
  pickClimb() {
    const targets = this.world.climbTargets(this.x, this.y);
    if (!targets.length) {
      this.climbing = null;
      return;
    }
    const weights = targets.map((t) => 1 / (1 + Math.abs(t.edgeX - (this.x + this.world.winW / 2)) / 300));
    let r = this.rng() * weights.reduce((a, b) => a + b, 0);
    const t = targets.find((_, i) => (r -= weights[i]) < 0) ?? targets[0];
    this.climbing = { surfaceId: t.surface.id, edgeX: t.edgeX, side: t.side, top: t.surface.top };
  }

  /** La fenêtre du chat change de taille : on garde ses pieds au même endroit. */
  resize(winW: number, winH: number, px: number) {
    const cx = this.x + this.world.winW / 2;
    const feet = this.y + this.world.winH;
    this.world.setSize(winW, winH, px);
    this.x = cx - winW / 2;
    this.y = feet - winH;
  }

  get onFloor() {
    return this.surface?.kind === "floor";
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
    this.chase = null;
    if (this.state.name === "sleep" || this.state.name === "lie_down") this.go("wake_up");
    else if (this.state.interruptible && this.state.name !== "dragged") this.go("go_eat");
  }

  finishMeal() {
    this.food = null;
    NEED_EVENTS.ate(this.needs);
    this.onEvent?.("ate");
  }

  /** Va dormir dans son panier pendant `seconds` (mode « ne pas déranger »). */
  rest(seconds: number) {
    // Le coin le plus proche (gauche ou droit) de l'écran où il se trouve.
    const area = this.world.areaOf(this.x, this.y);
    const side = this.x + this.world.winW / 2 < area.x + area.width / 2 ? -1 : 1;
    this.basket = { until: this.clock + seconds, side, speed: 0 };
    this.chase = null;
    if (this.state.interruptible || this.state.name === "wake_up") this.go(this.restTarget());
  }

  stopRest() {
    this.basket = null;
  }

  get resting() {
    return this.basket !== null;
  }

  /** Mode jeu : il poursuit le curseur pendant `seconds`. */
  play(seconds: number) {
    this.chase = { until: this.clock + seconds, nextPounce: 0 };
    this.basket = null;
    if (this.state.name === "sleep" || this.state.name === "lie_down") this.go("wake_up");
    else if (this.state.interruptible) this.go("chase");
  }

  stopPlay() {
    if (!this.chase) return;
    this.chase = null;
    NEED_EVENTS.played(this.needs);
    this.onEvent?.("play_end");
  }

  get playing() {
    return this.chase !== null;
  }

  startDrag() {
    if (this.state.name !== "dragged") this.go("dragged");
    this.vx = 0;
    this.vy = 0;
    this.lastDragAt = this.clock;
  }

  /** Suit la souris ; mémorise sa vitesse pour pouvoir le lancer. */
  dragTo(x: number, y: number) {
    const dt = this.clock - this.lastDragAt;
    if (dt > 0) {
      this.vx = 0.5 * this.vx + 0.5 * ((x - this.x) / dt);
      this.vy = 0.5 * this.vy + 0.5 * ((y - this.y) / dt);
      this.lastDragAt = this.clock;
    }
    this.x = x;
    this.y = y;
  }

  release() {
    if (this.state.name !== "dragged") return;
    const max = MAX_THROW * this.unit;
    this.vx = Math.max(-max, Math.min(max, this.vx));
    this.vy = Math.max(-max, Math.min(max, this.vy));
    this.go("fall");
  }

  get sleeping() {
    return this.state.name === "sleep" || this.state.name === "basket";
  }
}
