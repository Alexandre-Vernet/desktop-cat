// Le monde du chat : les zones de travail des moniteurs (écran moins la barre des tâches),
// en pixels physiques de l'écran virtuel. Pas de dépendance à Tauri → testable.

export interface WorkArea { x: number; y: number; width: number; height: number; scale: number }

export class World {
  constructor(
    public areas: WorkArea[],
    /** Taille de la fenêtre du chat, en pixels physiques. */
    public winW: number,
    public winH: number,
    /** Taille d'un pixel du sprite, en pixels physiques. */
    public px = 4,
  ) {}

  /** La zone de travail sous le point (x, y) — ou la plus proche si le point est hors de tout écran. */
  areaAt(x: number, y: number): WorkArea {
    let best = this.areas[0];
    let bestDist = Infinity;
    for (const a of this.areas) {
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

  /** Y de la fenêtre quand le chat est posé au sol (au-dessus de la barre des tâches). */
  floorY(x: number, y: number): number {
    const a = this.areaOf(x, y);
    return a.y + a.height - this.winH;
  }

  /** Bornes horizontales de la fenêtre dans la zone courante. */
  bounds(x: number, y: number): { min: number; max: number } {
    const a = this.areaOf(x, y);
    return { min: a.x, max: a.x + a.width - this.winW };
  }
}
