// L'arbre à chat : y aller, sauter d'étage en étage, se faire les griffes, taper le pompon, observer.
import { between } from "../../engine/random";
import { POMPON, TREE_LEVELS, TREE_POST } from "../../world/tree";
import type { Surface } from "../../world/screens";
import type { Cat } from "../Cat";
import { NEED_EVENTS } from "../needs";
import { aimLeap, airStep, hopOff, moveToward } from "../motion";
import { WALK_SPEED } from "./walk";
import type { CatState, StateName } from "./types";

const CELL = 32;
/** Colonne de la pointe des pattes avant dans l'animation « scratch » (chat tourné vers la droite). */
export const SCRATCH_TIP = 25;
/** Colonne de la pointe de la patte dans l'animation « swat ». */
export const SWAT_TIP = 22;

type Goal = "climb" | "scratch" | "pompon";

/** Où se placer au sol (x de la fenêtre du chat, et sens) pour chaque activité. */
export function treeSpot(cat: Cat, goal: Goal): { x: number; dir: 1 | -1 } | null {
  const t = cat.world.tree;
  if (!t) return null;
  const half = cat.world.winW / 2;
  let x: number;
  let dir: 1 | -1;
  if (goal === "climb") {
    // Un peu à gauche de la plateforme du bas, pour s'élancer dessus.
    x = t.x + (TREE_LEVELS[0].x1 - 10) * t.px - half;
    dir = 1;
  } else if (goal === "scratch") {
    // À droite du poteau, tourné vers lui : la pointe des pattes (retournées) touche le poteau.
    x = t.x + (TREE_POST.x2 + 1 - (CELL - 1 - SCRATCH_TIP)) * t.px;
    dir = -1;
  } else {
    // À gauche du pompon, la patte à sa hauteur.
    x = t.x + (POMPON.x - POMPON.r - 1 - SWAT_TIP) * t.px;
    dir = 1;
  }
  const { min, max } = cat.world.bounds(cat.x, cat.y);
  return { x: Math.min(Math.max(x, min), max), dir };
}

/** Va au pied de l'arbre, puis enchaîne sur l'activité (s'élancer, se faire les griffes, taper le pompon). */
function goTo(name: StateName, goal: Goal, then: StateName): CatState {
  return {
    name,
    animation: "walk",
    loop: true,
    interruptible: true,
    enter: (cat) => { cat.timer = 25; },
    update: (cat, dt) => {
      const spot = cat.world.treeFree ? treeSpot(cat, goal) : null;
      if (!spot || cat.timer <= 0) {
        cat.treeUnreachable();
        return "idle";
      }
      // En mode panier il est pressé d'aller se coucher : il court.
      if (cat.basket) cat.anim.play("run");
      const speed = (cat.basket ? 4 : 1.6) * WALK_SPEED * cat.unit;
      const r = moveToward(cat, spot.x, speed, dt);
      if (r === "dropped") return "fall";
      if (r === "blocked") {
        cat.treeUnreachable();
        return "idle";
      }
      if (r !== "arrived") return null;
      if (!cat.onFloor) {
        hopOff(cat); // arrivé au-dessus, mais sur une fenêtre : on descend d'abord
        return "fall";
      }
      cat.dir = spot.dir;
      return then;
    },
  };
}

export const GoTree = goTo("go_tree", "climb", "tree_up");
export const GoScratch = goTo("go_scratch", "scratch", "scratch");
export const GoPompon = goTo("go_pompon", "pompon", "pompon");

/** L'étage de l'arbre où il se trouve (-1 = au sol ou ailleurs). */
export function treeLevel(cat: Cat): number {
  const s = cat.surface;
  return s?.kind === "tree" ? cat.world.treeLevels.findIndex((l) => l.id === s.id) : -1;
}

const center = (s: Surface) => (s.x1 + s.x2) / 2;

/** Saute vers l'étage choisi par `pick` (centre visé, hauteur des pieds). */
function leap(name: StateName, pick: (cat: Cat) => { tx: number; top: number } | null): CatState {
  return {
    name,
    animation: "jump",
    loop: true,
    interruptible: false,
    enter: (cat) => {
      const target = cat.world.treeFree ? pick(cat) : null;
      cat.leaping = target !== null;
      if (target) aimLeap(cat, target.tx, target.top);
    },
    update: (cat, dt) => {
      if (!cat.leaping) return "idle";
      return airStep(cat, dt) ? "land" : null;
    },
  };
}

export const TreeUp = leap("tree_up", (cat) => {
  const levels = cat.world.treeLevels;
  const next = cat.onFloor ? levels[0] : levels[treeLevel(cat) + 1];
  if (!next || (!cat.onFloor && treeLevel(cat) < 0)) return null;
  return { tx: center(next), top: next.top };
});

export const TreeDown = leap("tree_down", (cat) => {
  const i = treeLevel(cat);
  if (i < 0) return null;
  if (i > 0) {
    const below = cat.world.treeLevels[i - 1];
    return { tx: center(below), top: below.top };
  }
  // De la plateforme du bas jusqu'au sol, vers l'extérieur de l'arbre (à gauche).
  const px = cat.world.px;
  const { min, max } = cat.world.bounds(cat.x, cat.y);
  const half = cat.world.winW / 2;
  const tx = Math.min(Math.max(cat.x + half - 22 * px, min + half), max + half);
  return { tx, top: cat.world.floorY(cat.x, cat.y) + cat.world.winH };
});

/** Se fait les griffes sur le poteau. */
export const Scratch: CatState = {
  name: "scratch",
  animation: "scratch",
  loop: true,
  interruptible: true,
  enter: (cat) => { cat.timer = between(cat.rng, 2.5, 5); },
  update: (cat) => {
    if (cat.timer > 0 && cat.world.treeFree) return null;
    NEED_EVENTS.played(cat.needs, 0.1);
    return "idle";
  },
};

/** Tape le pompon qui pend sous la plateforme du bas, plusieurs fois. */
export const Pompon: CatState = {
  name: "pompon",
  animation: "swat",
  loop: false,
  interruptible: true,
  enter: (cat) => {
    cat.timer = between(cat.rng, 3, 7);
    cat.onEvent?.("pompon");
  },
  update: (cat) => {
    if (!cat.anim.done) return null;
    if (cat.timer <= 0 || !cat.world.treeFree) return "idle";
    NEED_EVENTS.played(cat.needs, 0.04);
    cat.anim.play("swat", false);
    cat.onEvent?.("pompon");
    return null;
  },
};

const faceCursor = (cat: Cat) => {
  const c = cat.ctx.cursor;
  if (!c) return;
  cat.dir = c.x >= cat.x + cat.world.winW / 2 ? 1 : -1;
  // Le curseur au-dessus de sa tête : il lève les yeux.
  const tag = c.y < cat.y + cat.world.winH / 2 ? "look_up" : "watch";
  if (cat.anim.tag !== tag) cat.anim.play(tag, tag === "watch");
};

/** Observe (surtout du haut de l'arbre) : suit le curseur des yeux. */
export const Watch: CatState = {
  name: "watch",
  animation: "watch",
  loop: true,
  interruptible: true,
  enter: (cat) => {
    cat.timer = between(cat.rng, 4, 10);
    faceCursor(cat);
  },
  update: (cat) => {
    faceCursor(cat);
    return cat.timer <= 0 ? cat.brain(cat) : null;
  },
};
