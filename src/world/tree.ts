// L'arbre à chat : sa forme (en pixels du sprite) et ses plateformes. Doit correspondre au dessin
// de scripts/gen-sprites.mjs (drawTree). Pas de dépendance à Tauri → testable.

/** Taille du sprite de l'arbre, en pixels du sprite. */
export const TREE_W = 56;
export const TREE_H = 84;

/** Plateformes, de la plus basse à la plus haute : x1–x2 = zone où peut se tenir le centre du chat. */
export const TREE_LEVELS = [
  { id: "low", x1: 3, x2: 24, top: 60 },
  { id: "mid", x1: 31, x2: 52, top: 40 },
  { id: "top", x1: 6, x2: 26, top: 18 },
] as const;

/** Le poteau en sisal (pour se faire les griffes) : colonnes x1–x2. */
export const TREE_POST = { x1: 25, x2: 30 };

/** Le pompon : accroché sous la plateforme du bas, en (x, pivotY), au bout d'une ficelle de longueur len. */
export const POMPON = { x: 4, pivotY: 65, len: 15, r: 2 };

/** Position de l'arbre à l'écran : coin supérieur gauche (pixels physiques) et taille d'un pixel du sprite. */
export interface TreePlace { x: number; y: number; px: number }

/** Côté de l'écran où se trouve l'arbre (réglage), ou « off ». */
export type TreeSide = "left" | "right" | "off";

/** Marge entre l'arbre et le bord de l'écran, en pixels du sprite. */
const MARGIN = 24;

/** Où poser l'arbre sur l'écran `area` (coin bas gauche ou bas droit, posé sur la barre des tâches). */
export function placeTree(
  area: { x: number; y: number; width: number; height: number },
  side: "left" | "right",
  px: number,
): TreePlace {
  const w = TREE_W * px;
  const x = side === "left" ? area.x + MARGIN * px : area.x + area.width - w - MARGIN * px;
  return { x, y: area.y + area.height - TREE_H * px, px };
}
