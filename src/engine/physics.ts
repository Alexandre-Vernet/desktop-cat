/** Gravité en pixels logiques / s² (multipliée par l'échelle DPI au moment de l'appliquer). */
export const GRAVITY = 2400;
export const MAX_FALL_SPEED = 3000;

export interface Body { y: number; vy: number }

/** Applique la gravité. Renvoie true si le corps a touché le sol (et le pose dessus). */
export function fallStep(body: Body, floorY: number, dt: number, unit: number): boolean {
  body.vy = Math.min(body.vy + GRAVITY * unit * dt, MAX_FALL_SPEED * unit);
  body.y += body.vy * dt;
  if (body.y >= floorY) {
    body.y = floorY;
    body.vy = 0;
    return true;
  }
  return false;
}
