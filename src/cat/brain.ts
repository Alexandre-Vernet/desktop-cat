import { weightedPick } from "../engine/random";
import type { Cat } from "./Cat";
import type { StateName } from "./states";
import { treeLevel } from "./states/tree";

export type Brain = (cat: Cat) => StateName;

/** Au-delà, on considère que l'utilisateur est absent (s). */
export const USER_AWAY_SECONDS = 5 * 60;

/** Bonus de sommeil selon l'heure : un chat est plus endormi le soir et la nuit. */
export function nightBonus(hour: number): number {
  if (hour >= 22 || hour < 7) return 0.8;
  if (hour >= 19) return 0.3;
  if (hour >= 13 && hour < 15) return 0.2; // sieste digestive
  return 0;
}

/**
 * Utility AI : chaque comportement reçoit un score selon les jauges et le contexte,
 * puis tirage pondéré (pas toujours le max → imprévisible).
 */
const canClimb = (cat: Cat) => cat.onFloor && cat.world.climbTargets(cat.x, cat.y).length > 0;

export const utilityBrain: Brain = (cat) => {
  if (cat.food) return "go_eat";
  if (cat.chase) return "chase";
  if (cat.basket) return cat.restTarget();
  if (cat.calm) return cat.rng() < 0.8 ? "idle" : "groom";
  const { energy, hunger, mood, boredom } = cat.needs;
  const away = cat.ctx.userIdle > USER_AWAY_SECONDS;
  const level = treeLevel(cat);
  const onTree = level >= 0;
  const atTop = onTree && level === cat.world.treeLevels.length - 1;
  const tree = cat.onFloor && cat.treeAvailable && !away;

  if (onTree) {
    // Sur l'arbre : on s'y repose, on observe, on monte ou on redescend.
    const scores: Partial<Record<StateName, number>> = {
      idle: 0.4,
      groom: 0.3 + (mood > 0.6 ? 0.2 : 0),
      watch: 0.4 + (atTop ? 0.6 : 0),
      lie_down: 0.1 + (1 - energy) * 2 + nightBonus(cat.ctx.hour) + (away ? 3 : 0) + (atTop ? 0.8 : -0.3),
      tree_up: !atTop && energy > 0.2 ? 0.3 + (1 - energy) * 1.5 + boredom * 0.3 : 0,
      tree_down: away ? 0 : 0.15 + boredom * 0.8 + (hunger > 0.7 ? 0.6 : 0),
      meow: hunger > 0.7 ? hunger * 0.6 : 0,
    };
    const current = cat.state.name;
    if (scores[current] !== undefined) scores[current]! *= 0.4;
    return weightedPick(cat.rng, scores as Record<StateName, number>);
  }

  const scores: Partial<Record<StateName, number>> = {
    lie_down: 0.1 + (1 - energy) * 2 + nightBonus(cat.ctx.hour) + (away ? 3 : 0),
    walk: boredom * 1.2 + energy * 0.5 - (away ? 1 : 0),
    groom: 0.3 + (mood > 0.6 ? 0.3 : 0),
    idle: 0.5,
    run: energy > 0.8 && !away ? 0.4 * boredom + 0.1 : 0,
    meow: hunger > 0.7 ? hunger * 0.8 : 0,
    // Escalader une fenêtre : quand il s'ennuie, a de l'énergie et qu'il y en a une à portée.
    // Aller taper dans la pelote qui traîne.
    chase_ball: cat.ballAvailable && !away && energy > 0.3 ? 0.1 + boredom * 0.6 : 0,
    go_climb: canClimb(cat) && !away && energy > 0.4 ? 0.15 + boredom * 0.5 : 0,
    // L'arbre à chat : y grimper (surtout fatigué, pour dormir en haut), se faire les griffes, le pompon.
    go_tree: tree && energy > 0.2 ? 0.15 + boredom * 0.4 + (energy < 0.5 ? (1 - energy) * 1.2 : 0) : 0,
    go_scratch: tree ? 0.08 + boredom * 0.3 + (mood > 0.6 ? 0.05 : 0) : 0,
    go_pompon: tree && energy > 0.3 ? 0.08 + boredom * 0.4 : 0,
  };
  // Évite de répéter trop souvent la même chose.
  const current = cat.state.name;
  if (scores[current] !== undefined) scores[current]! *= 0.4;

  return weightedPick(cat.rng, scores as Record<StateName, number>);
};
