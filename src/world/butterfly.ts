// Un papillon qui passe de temps en temps : il volette autour du chat, s'enfuit quand il bondit,
// se pose parfois sur sa tête quand il dort, puis repart. Positions en pixels physiques (centre).
// Pas de dépendance à Tauri → testable.
import { between, type Rng } from "../engine/random";
import type { WorkArea } from "./screens";

/** Ce que le papillon sait du chat, à chaque pas. */
export interface CatView {
  /** Centre horizontal et haut de la tête (pixels physiques). */
  x: number;
  headY: number;
  /** Pieds du chat (pixels physiques). */
  feet: number;
  airborne: boolean;
  sleeping: boolean;
}

/** Couleurs possibles du papillon : [aile, bord de l'aile]. */
export const FLY_COLORS: [string, string][] = [
  ["#5aa0f0", "#244f96"], // bleu
  ["#f39a2b", "#3a2414"], // monarque
  ["#f4d64e", "#7c5e0e"], // citron
  ["#f08cc8", "#8e3270"], // rose
  ["#f4f1ea", "#6c6a66"], // piéride
];

type Mode = "visit" | "perch" | "leave";

const SPEED = 90; // px logiques / s
const FLEE_SPEED = 260;
const LEAVE_SPEED = 140;

export class Butterfly {
  vx = 0;
  vy = 0;
  mode: Mode = "visit";
  /** Posé sur la tête du chat. */
  perched = false;
  /** Fini : sorti de l'écran. */
  done = false;
  private age = 0;
  private target = { x: 0, y: 0 };
  private retargetIn = 0;
  private fleeUntil = 0;
  private perchUntil = 0;
  private leaveX = 0;

  constructor(
    public x: number,
    public y: number,
    private readonly rng: Rng,
    /** Échelle DPI : multiplie les distances et vitesses exprimées en pixels logiques. */
    public unit = 1,
    /** Durée de la visite (s). */
    private readonly visit = between(rng, 35, 70),
  ) {
    this.target = { x, y };
  }

  /** Il s'en va tout de suite (rangé, chat caché…). */
  leave(area: WorkArea) {
    this.mode = "leave";
    this.perched = false;
    this.leaveX = this.x < area.x + area.width / 2 ? area.x - 80 * this.unit : area.x + area.width + 80 * this.unit;
  }

  step(dt: number, area: WorkArea, cat: CatView) {
    const u = this.unit;
    this.age += dt;
    this.retargetIn -= dt;

    if (this.mode === "visit") {
      if (this.age > this.visit) this.leave(area);
      else if (cat.sleeping && this.age > 3 && this.rng() < 0.3 * dt) this.mode = "perch";
    }
    if (this.mode === "perch" && !cat.sleeping) this.leave(area); // il se réveille : envolé

    let speed = SPEED * u;
    if (this.mode === "perch") {
      // Se pose délicatement sur sa tête, y reste un moment.
      const spot = { x: cat.x, y: cat.headY - 3 * u };
      if (!this.perched && Math.hypot(spot.x - this.x, spot.y - this.y) < 6 * u) {
        this.perched = true;
        this.perchUntil = this.age + between(this.rng, 10, 25);
      }
      if (this.perched) {
        this.x = spot.x;
        this.y = spot.y;
        this.vx = this.vy = 0;
        if (this.age > this.perchUntil) this.leave(area);
        return;
      }
      this.target = spot;
      speed = 60 * u;
    } else if (this.mode === "leave") {
      this.target = { x: this.leaveX, y: area.y + area.height * 0.3 };
      speed = LEAVE_SPEED * u;
      if (Math.abs(this.x - this.leaveX) < 20 * u) this.done = true;
    } else {
      // Le chat bondit tout près : il s'enfuit vers le haut.
      const near = Math.hypot(cat.x - this.x, cat.headY - this.y) < 110 * u;
      if (cat.airborne && near && this.age > this.fleeUntil) {
        this.fleeUntil = this.age + 1.2;
        this.target = {
          x: this.x + (this.x >= cat.x ? 1 : -1) * between(this.rng, 80, 200) * u,
          y: this.y - between(this.rng, 120, 220) * u,
        };
        this.retargetIn = 1.2;
      } else if (this.retargetIn <= 0 || Math.hypot(this.target.x - this.x, this.target.y - this.y) < 15 * u) {
        // Volette autour du chat, à hauteur de bond (parfois un peu trop haut pour lui).
        this.target = {
          x: cat.x + between(this.rng, -260, 260) * u,
          y: cat.feet - between(this.rng, 70, 330) * u,
        };
        this.retargetIn = between(this.rng, 1.2, 3);
      }
      if (this.age < this.fleeUntil) speed = FLEE_SPEED * u;
      // Reste dans l'écran.
      this.target.x = Math.min(Math.max(this.target.x, area.x + 30 * u), area.x + area.width - 30 * u);
      this.target.y = Math.min(Math.max(this.target.y, area.y + 40 * u), area.y + area.height - 25 * u);
    }

    // Vol : se dirige vers sa cible en douceur, avec le battement d'ailes qui le fait monter et descendre.
    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, dt * 2.5);
    this.vx += ((dx / d) * speed - this.vx) * k;
    this.vy += ((dy / d) * speed - this.vy) * k;
    this.x += this.vx * dt;
    this.y += this.vy * dt + Math.sin(this.age * 9) * 40 * u * dt;
  }
}
