// Jauges internes (0 → 1) qui pilotent les choix du chat. Tous les réglages de rythme sont ici.
import type { StateName } from "./states/types";

export interface Needs {
  energy: number;
  hunger: number;
  mood: number;
  boredom: number;
}

export const defaultNeeds = (): Needs => ({ energy: 0.8, hunger: 0.3, mood: 0.7, boredom: 0.3 });

const MIN = 60;
const HOUR = 3600;

/** Variation par seconde de l'énergie selon l'activité. */
const ENERGY_RATE: Partial<Record<StateName, number>> = {
  sleep: 1 / (5 * MIN), // une sieste de 5 min recharge tout
  basket: 1 / (5 * MIN),
  walk: -1 / (10 * MIN),
  run: -1 / (2 * MIN),
  go_eat: -1 / (2 * MIN),
  chase: -1 / (2 * MIN),
  chase_ball: -1 / (2 * MIN),
  swat: -1 / (2 * MIN),
  pounce: -1 / MIN,
  climb: -1 / (3 * MIN),
};
const ENERGY_DEFAULT = -1 / (30 * MIN);

/** Ennui : monte quand il reste éveillé sans rien faire, baisse quand il bouge. */
const BOREDOM_RATE: Partial<Record<StateName, number>> = {
  idle: 1 / (5 * MIN),
  look: 0,
  sleep: -1 / (10 * MIN),
  basket: -1 / (10 * MIN),
  walk: -1 / (2 * MIN),
  run: -1 / MIN,
  petted: -1 / MIN,
  groom: 0,
  eat: 0,
  chase: -1 / MIN,
  chase_ball: -1 / MIN,
  swat: -1 / MIN,
  pounce: -1 / MIN,
  climb: -1 / (2 * MIN),
  go_climb: -1 / (2 * MIN),
};
const BOREDOM_DEFAULT = 0;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function tickNeeds(n: Needs, state: StateName, dt: number) {
  n.energy = clamp(n.energy + (ENERGY_RATE[state] ?? ENERGY_DEFAULT) * dt);
  n.boredom = clamp(n.boredom + (BOREDOM_RATE[state] ?? BOREDOM_DEFAULT) * dt);
  n.hunger = clamp(n.hunger + (dt / (3 * HOUR)) * (state === "sleep" || state === "basket" ? 0.5 : 1));

  // L'humeur revient doucement vers 0,5 ; la faim et l'ennui la font baisser.
  let mood = n.mood + (0.5 - n.mood) * (dt / (30 * MIN));
  if (n.hunger > 0.7) mood -= dt / (20 * MIN);
  if (n.boredom > 0.8) mood -= dt / (40 * MIN);
  n.mood = clamp(mood);
}

export const NEED_EVENTS = {
  petted: (n: Needs) => { n.mood = clamp(n.mood + 0.08); n.boredom = clamp(n.boredom - 0.1); },
  ate: (n: Needs) => { n.hunger = 0; n.mood = clamp(n.mood + 0.3); },
  annoyed: (n: Needs) => { n.mood = clamp(n.mood - 0.2); },
  played: (n: Needs, amount = 0.2) => { n.mood = clamp(n.mood + amount); n.boredom = clamp(n.boredom - amount * 1.5); },
};

/** Ce qui s'est passé pendant que l'app était fermée : il a dormi… et il a faim. */
export function applyAbsence(n: Needs, seconds: number) {
  if (!(seconds > 0)) return;
  n.hunger = clamp(n.hunger + seconds / (3 * HOUR));
  n.energy = clamp(n.energy + seconds / (10 * MIN));
  n.boredom = clamp(n.boredom + seconds / (2 * HOUR));
  n.mood = clamp(n.mood + (0.5 - n.mood) * Math.min(1, seconds / (6 * HOUR)));
}
