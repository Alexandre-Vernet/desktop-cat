// Mouvements partagés par plusieurs états : vol (chute, saut, lancer) et déplacement au sol.
import { GRAVITY, MAX_FALL_SPEED } from "../engine/physics";
import type { Surface } from "../world/screens";
import type { Cat } from "./Cat";

/** Petit saut pour descendre d'une fenêtre (px logiques / s). */
const HOP_VX = 120;
const HOP_VY = -260;

/**
 * Un pas de physique en l'air : gravité, rebond sur les bords de l'écran virtuel,
 * atterrissage sur la première surface traversée. Renvoie la surface atteinte, ou null.
 */
export function airStep(cat: Cat, dt: number): Surface | null {
  const w = cat.world;
  const prevFeet = cat.y + w.winH;
  cat.vy = Math.min(cat.vy + GRAVITY * cat.unit * dt, MAX_FALL_SPEED * cat.unit);
  cat.x += cat.vx * dt;
  cat.y += cat.vy * dt;

  // Murs : les bords gauche/droit de l'ensemble des écrans, et le haut.
  const minX = Math.min(...w.areas.map((a) => a.x));
  const maxX = Math.max(...w.areas.map((a) => a.x + a.width)) - w.winW;
  if (cat.x < minX || cat.x > maxX) {
    cat.x = Math.min(Math.max(cat.x, minX), maxX);
    cat.vx = -cat.vx * 0.3;
  }
  const minY = Math.min(...w.areas.map((a) => a.y)) - w.winH / 2;
  if (cat.y < minY) {
    cat.y = minY;
    cat.vy = Math.max(cat.vy, 0);
  }

  const cx = cat.x + w.winW / 2;
  const feet = cat.y + w.winH;
  let landed: Surface | null = null;
  if (cat.vy >= 0) landed = w.landing(cx, prevFeet, feet);

  // Filet de sécurité : sous le sol de l'écran (ex. lâché sur la barre des tâches).
  if (!landed) {
    const area = w.areaOf(cat.x, cat.y);
    if (feet > area.y + area.height) landed = w.supportAt(cx, area.y + area.height) ?? null;
  }

  if (landed) {
    cat.y = landed.top - w.winH;
    cat.vx = 0;
    cat.vy = 0;
    cat.surface = landed;
  }
  return landed;
}

/** Prépare un petit saut pour descendre de la surface (l'état appelant renvoie « fall »). */
export function hopOff(cat: Cat) {
  cat.vx = cat.dir * HOP_VX * cat.unit;
  cat.vy = HOP_VY * cat.unit;
  cat.surface = null;
}

/**
 * Prépare un saut (l'état appelant passe ensuite par airStep) : une parabole qui part des pieds du chat,
 * monte `margin` pixels du sprite au-dessus du plus haut des deux points, et retombe avec le centre du chat
 * en `tx`, les pieds sur la hauteur `top`.
 */
export function aimLeap(cat: Cat, tx: number, top: number, margin = 10) {
  const g = GRAVITY * cat.unit;
  const feet = cat.y + cat.world.winH;
  const cx = cat.x + cat.world.winW / 2;
  const rise = feet - top; // > 0 : la cible est plus haute
  const apex = Math.max(0, rise) + margin * cat.world.px; // hauteur de l'apogée au-dessus du départ
  const tUp = Math.sqrt((2 * apex) / g);
  const tDown = Math.sqrt((2 * (apex - rise)) / g);
  cat.vy = -Math.sqrt(2 * g * apex);
  cat.vx = (tx - cx) / (tUp + tDown);
  cat.dir = tx >= cx ? 1 : -1;
  cat.surface = null;
}

/**
 * Bloqué au bord de sa surface en poursuivant quelque chose : sur l'arbre, il descend d'un étage
 * (« tree_down ») ; ailleurs, il s'arrête et lève les yeux au lieu de courir sur place (null).
 */
export function blockedAtEdge(cat: Cat): "tree_down" | null {
  if (cat.surface?.kind === "tree") return "tree_down";
  if (cat.anim.tag !== "look_up") cat.anim.play("look_up", false);
  return null;
}

export type MoveResult = "arrived" | "moving" | "blocked" | "dropped";

/**
 * Avance vers `targetX` (x de la fenêtre) sur la surface courante.
 * Au bord d'une fenêtre : saute en bas si `allowDrop`, sinon s'arrête (« blocked »).
 */
export function moveToward(cat: Cat, targetX: number, speed: number, dt: number, allowDrop = true): MoveResult {
  const dx = targetX - cat.x;
  const step = speed * dt;
  if (Math.abs(dx) <= step) {
    cat.x = targetX;
    return "arrived";
  }
  cat.dir = dx > 0 ? 1 : -1;
  const { min, max } = cat.world.walkBounds(cat.surface, cat.x, cat.y);
  const next = cat.x + cat.dir * step;
  if (next < min || next > max) {
    cat.x = Math.min(Math.max(next, min), max);
    if (cat.surface && cat.surface.kind !== "floor" && allowDrop) {
      hopOff(cat);
      return "dropped";
    }
    return "blocked";
  }
  cat.x = next;
  return "moving";
}
