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
    if (cat.surface?.kind === "window" && allowDrop) {
      hopOff(cat);
      return "dropped";
    }
    return "blocked";
  }
  cat.x = next;
  return "moving";
}
