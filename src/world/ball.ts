// La pelote : un objet physique (gravité, rebonds, roulement) qui vit sur les mêmes surfaces que le chat.
// Pas de dépendance à Tauri → testable. Positions en pixels physiques, (x, y) = centre de la pelote.
import { GRAVITY, MAX_FALL_SPEED } from "../engine/physics";
import type { Surface, World } from "./screens";

/** Coefficient de rebond au sol (0 = pas de rebond, 1 = rebond parfait). */
const BOUNCE = 0.45;
/** En dessous de cette vitesse verticale (px logiques / s), elle ne rebondit plus. */
const MIN_BOUNCE_SPEED = 180;
/** Décélération en roulant (px logiques / s²). */
const ROLL_FRICTION = 320;
/** Freinage dans l'air (par seconde). */
const AIR_DRAG = 0.25;
const MAX_THROW = 2400;

export class Ball {
  vx = 0;
  vy = 0;
  surface: Surface | null = null;
  /** Tenue par l'utilisateur. */
  held = false;
  /** Angle de roulement (radians), pour l'affichage. */
  angle = 0;
  private holdClock = 0;
  private lastHoldAt = 0;

  constructor(
    public x: number,
    public y: number,
    /** Rayon, en pixels physiques. */
    public r: number,
    /** Échelle DPI : multiplie les vitesses exprimées en pixels logiques. */
    public unit = 1,
  ) {}

  get bottom() {
    return this.y + this.r;
  }

  get airborne() {
    return this.surface === null && !this.held;
  }

  /** En mouvement (en l'air, qui roule, ou tenue) : c'est ce qui attire le chat. */
  get moving() {
    return this.held || this.airborne || Math.abs(this.vx) > 20 * this.unit;
  }

  /** Un coup de patte (ou un lancer). */
  kick(vx: number, vy: number) {
    this.vx = vx;
    this.vy = vy;
    this.surface = null;
  }

  grab() {
    this.held = true;
    this.vx = this.vy = 0;
    this.surface = null;
    this.lastHoldAt = this.holdClock;
  }

  /** Suit la souris ; mémorise sa vitesse pour le lancer. */
  holdAt(x: number, y: number) {
    const dt = this.holdClock - this.lastHoldAt;
    if (dt > 0) {
      this.vx = 0.5 * this.vx + 0.5 * ((x - this.x) / dt);
      this.vy = 0.5 * this.vy + 0.5 * ((y - this.y) / dt);
      this.lastHoldAt = this.holdClock;
    }
    this.x = x;
    this.y = y;
  }

  release() {
    if (!this.held) return;
    this.held = false;
    const max = MAX_THROW * this.unit;
    this.kick(Math.max(-max, Math.min(max, this.vx)), Math.max(-max, Math.min(max, this.vy)));
  }

  step(dt: number, world: World) {
    this.holdClock += dt;
    if (this.held) return;
    const u = this.unit;
    const prevX = this.x;

    if (this.surface) {
      // Au sol : elle roule et ralentit. Si la surface disparaît (fenêtre fermée…), elle tombe.
      const s = world.supportAt(this.x, this.bottom);
      if (!s) this.surface = null;
      else {
        this.surface = s;
        this.y = s.top - this.r;
        const dec = ROLL_FRICTION * u * dt;
        this.vx = Math.abs(this.vx) <= dec ? 0 : this.vx - Math.sign(this.vx) * dec;
        this.x += this.vx * dt;
        // Au bout d'une fenêtre : elle tombe à la frame suivante (plus de support).
      }
    }

    if (!this.surface) {
      const prevBottom = this.bottom;
      this.vy = Math.min(this.vy + GRAVITY * u * dt, MAX_FALL_SPEED * u);
      this.vx *= 1 - AIR_DRAG * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.vy >= 0) {
        let hit = world.landing(this.x, prevBottom, this.bottom);
        if (!hit) {
          const a = world.areaAt(this.x, this.y);
          if (this.bottom > a.y + a.height) hit = world.supportAt(this.x, a.y + a.height);
        }
        if (hit) {
          this.y = hit.top - this.r;
          if (this.vy > MIN_BOUNCE_SPEED * u) this.vy = -this.vy * BOUNCE;
          else {
            this.vy = 0;
            this.surface = hit;
          }
        }
      }
    }

    // Murs : les bords de l'ensemble des écrans.
    const minX = Math.min(...world.areas.map((a) => a.x)) + this.r;
    const maxX = Math.max(...world.areas.map((a) => a.x + a.width)) - this.r;
    if (this.x < minX || this.x > maxX) {
      this.x = Math.min(Math.max(this.x, minX), maxX);
      this.vx = -this.vx * 0.6;
    }
    const minY = Math.min(...world.areas.map((a) => a.y)) + this.r;
    if (this.y < minY) {
      this.y = minY;
      this.vy = Math.max(0, this.vy);
    }

    this.angle += (this.x - prevX) / this.r;
  }
}
