// Le monde du chat, en pixels physiques de l'écran virtuel. Pas de dépendance à Tauri → testable.
import type { Ball } from "./ball";
import type { Butterfly } from "./butterfly";
import { TREE_H, TREE_LEVELS, TREE_W, type TreePlace } from "./tree";
//  - les zones de travail des moniteurs (écran moins la barre des tâches) : leur bas est un sol ;
//  - les fenêtres ouvertes : le bord supérieur de chacune (partie non recouverte) est une plateforme ;
//  - l'arbre à chat, posé sur le bureau : ses plateformes, tant qu'aucune fenêtre ne le recouvre.

export interface WorkArea { x: number; y: number; width: number; height: number; scale: number }

/** Fenêtre d'une autre application, dans l'ordre Z (la plus en avant d'abord). */
export interface WinRect { id: number; x: number; y: number; w: number; h: number }

/** Une surface sur laquelle le chat peut marcher : un segment horizontal. */
export interface Surface {
  id: string;
  kind: "floor" | "window" | "tree";
  x1: number;
  x2: number;
  /** Y de la surface : les pieds du chat s'y posent. */
  top: number;
  /** Les extrémités sont-elles de vrais bords de fenêtre (et pas une découpe par une autre fenêtre) ? */
  realLeft: boolean;
  realRight: boolean;
}

/** Tolérance (px) pour considérer que les pieds sont posés sur une surface. */
export const SUPPORT_TOL = 3;

export class World {
  /** La pelote, si elle est sortie. */
  ball: Ball | null = null;
  /** Le papillon, s'il y en a un. */
  butterfly: Butterfly | null = null;
  private _windows: WinRect[] = [];
  private _surfaces: Surface[] | null = null;
  private _areas: WorkArea[];
  private _tree: TreePlace | null = null;

  constructor(
    areas: WorkArea[],
    /** Taille de la fenêtre du chat, en pixels physiques. */
    public winW: number,
    public winH: number,
    /** Taille d'un pixel du sprite, en pixels physiques. */
    public px = 4,
  ) {
    this._areas = areas;
  }

  get areas() { return this._areas; }
  set areas(a: WorkArea[]) { this._areas = a; this._surfaces = null; }

  /** Change la taille de la fenêtre du chat (réglage « Taille », DPI). */
  setSize(winW: number, winH: number, px: number) {
    this.winW = winW;
    this.winH = winH;
    this.px = px;
    this._surfaces = null; // le filtrage des plateformes dépend de la taille du chat
  }

  get windows() { return this._windows; }
  /** Met à jour les fenêtres (ordre Z, la plus en avant d'abord). */
  setWindows(w: WinRect[]) { this._windows = w; this._surfaces = null; }

  /** L'arbre à chat (null = pas d'arbre). */
  get tree() { return this._tree; }
  setTree(t: TreePlace | null) { this._tree = t; this._surfaces = null; }

  /** L'arbre est-il dégagé ? Il est posé sur le bureau : la moindre fenêtre par-dessus le masque. */
  get treeFree(): boolean {
    const t = this._tree;
    if (!t) return false;
    const w = TREE_W * t.px;
    const h = TREE_H * t.px;
    return !this._windows.some((r) => r.x < t.x + w && r.x + r.w > t.x && r.y < t.y + h && r.y + r.h > t.y);
  }

  /** Les plateformes de l'arbre, de la plus basse à la plus haute (vide si l'arbre est absent ou recouvert). */
  get treeLevels(): Surface[] {
    return this.surfaces.filter((s) => s.kind === "tree");
  }

  // --- Écrans ----------------------------------------------------------------------

  /** La zone de travail sous le point (x, y) — ou la plus proche si le point est hors de tout écran. */
  areaAt(x: number, y: number): WorkArea {
    let best = this._areas[0];
    let bestDist = Infinity;
    for (const a of this._areas) {
      const dx = Math.max(a.x - x, 0, x - (a.x + a.width));
      const dy = Math.max(a.y - y, 0, y - (a.y + a.height));
      const d = dx * dx + dy * dy;
      if (d < bestDist) { best = a; bestDist = d; }
    }
    return best;
  }

  /** Zone de travail du chat dont la fenêtre est en (x, y) (on regarde le centre de ses pieds). */
  areaOf(x: number, y: number): WorkArea {
    return this.areaAt(x + this.winW / 2, y + this.winH - 1);
  }

  /** Y de la fenêtre quand le chat est posé sur le sol de son écran. */
  floorY(x: number, y: number): number {
    const a = this.areaOf(x, y);
    return a.y + a.height - this.winH;
  }

  /**
   * Bornes horizontales (x de la fenêtre) au sol : l'écran courant, prolongé par les écrans voisins
   * qui le touchent (on passe d'un écran à l'autre en marchant).
   */
  bounds(x: number, y: number): { min: number; max: number } {
    const chain = this.floorChain(this.areaOf(x, y));
    return {
      min: Math.min(...chain.map((a) => a.x)),
      max: Math.max(...chain.map((a) => a.x + a.width)) - this.winW,
    };
  }

  private floorChain(start: WorkArea): WorkArea[] {
    const chain = [start];
    const touches = (a: WorkArea, b: WorkArea) =>
      (Math.abs(a.x + a.width - b.x) <= 2 || Math.abs(b.x + b.width - a.x) <= 2) &&
      a.y < b.y + b.height && b.y < a.y + a.height;
    for (let i = 0; i < chain.length; i++) {
      for (const a of this._areas) if (!chain.includes(a) && touches(chain[i], a)) chain.push(a);
    }
    return chain;
  }

  // --- Surfaces --------------------------------------------------------------------

  get surfaces(): Surface[] {
    return (this._surfaces ??= this.computeSurfaces());
  }

  private computeSurfaces(): Surface[] {
    const out: Surface[] = this._areas.map((a, i) => ({
      id: `floor:${i}`,
      kind: "floor",
      x1: a.x,
      x2: a.x + a.width,
      top: a.y + a.height,
      realLeft: true,
      realRight: true,
    }));

    this._windows.forEach((w, i) => {
      const top = w.y;
      const area = this.areaAt(w.x + w.w / 2, top);
      // Le chat doit tenir au-dessus du bord (exclut les fenêtres maximisées / collées en haut).
      if (top - this.winH < area.y || top >= area.y + area.height) return;

      // Partie du bord dans l'écran…
      let segs: [number, number][] = [[Math.max(w.x, area.x), Math.min(w.x + w.w, area.x + area.width)]];
      // …moins ce que recouvrent les fenêtres plus en avant.
      for (const above of this._windows.slice(0, i)) {
        if (!(above.y <= top && above.y + above.h > top)) continue;
        segs = segs.flatMap(([a, b]): [number, number][] => {
          const c1 = above.x;
          const c2 = above.x + above.w;
          if (c2 <= a || c1 >= b) return [[a, b]];
          return [[a, Math.min(b, c1)], [Math.max(a, c2), b]].filter(([s, e]) => e > s) as [number, number][];
        });
      }

      segs.forEach(([a, b], k) => {
        if (b - a < this.winW * 0.75) return; // trop étroit pour s'y promener
        out.push({
          id: `win:${w.id}:${k}`,
          kind: "window",
          x1: a,
          x2: b,
          top,
          realLeft: a === w.x,
          realRight: b === w.x + w.w,
        });
      });
    });
    const t = this._tree;
    if (t && this.treeFree) {
      for (const l of TREE_LEVELS) {
        out.push({
          id: `tree:${l.id}`,
          kind: "tree",
          x1: t.x + l.x1 * t.px,
          x2: t.x + l.x2 * t.px,
          top: t.y + l.top * t.px,
          realLeft: true,
          realRight: true,
        });
      }
    }
    return out;
  }

  surfaceById(id: string): Surface | undefined {
    return this.surfaces.find((s) => s.id === id);
  }

  /** La surface sur laquelle reposent des pieds en (cx, feetY), s'il y en a une. */
  supportAt(cx: number, feetY: number, tol = SUPPORT_TOL): Surface | null {
    let best: Surface | null = null;
    for (const s of this.surfaces) {
      if (cx < s.x1 || cx > s.x2 || Math.abs(s.top - feetY) > tol) continue;
      if (!best || Math.abs(s.top - feetY) < Math.abs(best.top - feetY)) best = s;
    }
    return best;
  }

  /** La première surface traversée par des pieds qui descendent de `fromFeet` à `toFeet`. */
  landing(cx: number, fromFeet: number, toFeet: number): Surface | null {
    let best: Surface | null = null;
    for (const s of this.surfaces) {
      if (cx < s.x1 || cx > s.x2) continue;
      if (s.top < fromFeet - SUPPORT_TOL || s.top > toFeet) continue;
      if (!best || s.top < best.top) best = s;
    }
    return best;
  }

  /** Bornes horizontales (x de la fenêtre) pour marcher sur la surface `s`. */
  walkBounds(s: Surface | null, x: number, y: number): { min: number; max: number } {
    if (!s || s.kind === "floor") return this.bounds(x, y);
    return { min: s.x1 - this.winW / 2, max: s.x2 - this.winW / 2 };
  }

  /** Bords de fenêtres que le chat peut escalader depuis le sol où il se trouve. */
  climbTargets(x: number, y: number): { surface: Surface; edgeX: number; side: 1 | -1 }[] {
    const floorTop = y + this.winH;
    const { min, max } = this.bounds(x, y);
    const out: { surface: Surface; edgeX: number; side: 1 | -1 }[] = [];
    for (const s of this.surfaces) {
      if (s.kind !== "window" || s.top > floorTop - this.winH) continue;
      // Côté gauche d'une fenêtre : le chat grimpe à sa gauche (la fenêtre est à sa droite → side = 1).
      if (s.realLeft && s.x1 - this.winW >= min) out.push({ surface: s, edgeX: s.x1, side: 1 });
      if (s.realRight && s.x2 <= max + this.winW) out.push({ surface: s, edgeX: s.x2, side: -1 });
    }
    return out;
  }
}
