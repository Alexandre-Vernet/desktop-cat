import { Cat } from "../src/cat/Cat";
import type { Brain } from "../src/cat/brain";
import { seeded } from "../src/engine/random";
import { parseAseprite, type AsepriteJson } from "../src/engine/sprite";
import { World } from "../src/world/screens";
import sheet from "../assets/sprites/cat.json";

export const anims = parseAseprite(sheet as AsepriteJson);

/** Un écran 1920×1040 (barre des tâches de 40 px), fenêtre du chat 128×128. */
export function makeCat(brain?: Brain, seed = 42) {
  const world = new World([{ x: 0, y: 0, width: 1920, height: 1040, scale: 1 }], 128, 128);
  const cat = new Cat(world, anims, seeded(seed), 1, brain);
  cat.spawn(800);
  return { cat, world };
}

/** Fait avancer la simulation de `seconds` par pas de 1/30 s. */
export function run(cat: Cat, seconds: number, onStep?: () => void) {
  for (let t = 0; t < seconds; t += 1 / 30) {
    cat.update(1 / 30);
    onStep?.();
  }
}
