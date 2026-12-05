import { describe, expect, it } from "vitest";
import type { Brain } from "../src/cat/brain";
import { treeSpot } from "../src/cat/states/tree";
import { seeded } from "../src/engine/random";
import { Butterfly } from "../src/world/butterfly";
import { placeTree } from "../src/world/tree";
import { makeCat, run } from "./helpers";

const FLOOR = 1040;
const W = 128;
const AREA = { x: 0, y: 0, width: 1920, height: 1040, scale: 1 };

function catWithTree(brain?: Brain) {
  const { cat, world } = makeCat(brain);
  world.setTree(placeTree(AREA, "right", 4));
  return { cat, world };
}

/** Le chat va jusqu'en haut de l'arbre (le cerveau ne fait que ça). */
function climbToTop() {
  const { cat, world } = catWithTree((c) => (c.surface?.kind === "tree" ? "tree_up" : "go_tree"));
  cat.needs.energy = 0.9;
  cat.go("go_tree");
  const seen = new Set<string>();
  run(cat, 40, () => {
    seen.add(cat.surface?.id ?? "-");
    if (cat.surface?.id === "tree:top") cat.brain = () => "idle";
  });
  return { cat, world, seen };
}

describe("arbre à chat : plateformes", () => {
  it("trois étages, du plus bas au plus haut", () => {
    const { world } = catWithTree();
    const tops = world.treeLevels.map((s) => s.top);
    expect(tops).toHaveLength(3);
    expect([...tops].sort((a, b) => b - a)).toEqual(tops);
    expect(world.tree!.y + 84 * 4).toBe(FLOOR);
  });

  it("une fenêtre par-dessus l'arbre le rend inaccessible", () => {
    const { world } = catWithTree();
    world.setWindows([{ id: 1, x: 1500, y: 600, w: 300, h: 300 }]);
    expect(world.treeFree).toBe(false);
    expect(world.treeLevels).toEqual([]);
    world.setWindows([{ id: 1, x: 100, y: 600, w: 300, h: 300 }]);
    expect(world.treeLevels).toHaveLength(3);
  });
});

describe("arbre à chat : le chat", () => {
  it("y va, et saute d'étage en étage jusqu'au lit", () => {
    const { cat, seen } = climbToTop();
    expect(seen).toContain("tree:low");
    expect(seen).toContain("tree:mid");
    expect(cat.surface?.id).toBe("tree:top");
  });

  it("en redescend étage par étage jusqu'au sol", () => {
    const { cat } = climbToTop();
    cat.brain = (c) => (c.surface?.kind === "tree" ? "tree_down" : "idle");
    cat.go("tree_down");
    const seen = new Set<string>();
    run(cat, 20, () => seen.add(cat.surface?.id ?? "-"));
    expect(seen).toContain("tree:mid");
    expect(seen).toContain("tree:low");
    expect(cat.onFloor).toBe(true);
    expect(cat.y + W).toBe(FLOOR);
  });

  it("une fenêtre recouvre l'arbre pendant qu'il y dort : il tombe et se retrouve au sol", () => {
    const { cat, world } = climbToTop();
    cat.go("sleep");
    world.setWindows([{ id: 1, x: 1400, y: 500, w: 500, h: 500 }]);
    run(cat, 5);
    expect(cat.surface?.kind).not.toBe("tree");
    expect(cat.y + W).toBeLessThanOrEqual(FLOOR);
  });

  it("en mode panier, il va dormir dans le lit en haut de l'arbre", () => {
    const { cat } = catWithTree(() => "idle");
    cat.rest(600);
    run(cat, 40);
    expect(cat.state.name).toBe("basket");
    expect(cat.surface?.id).toBe("tree:top");
  });

  it("se fait les griffes contre le poteau", () => {
    const { cat, world } = catWithTree(() => "idle");
    cat.go("go_scratch");
    let scratched = false;
    run(cat, 20, () => {
      if (cat.state.name === "scratch") {
        scratched = true;
        expect(cat.dir).toBe(-1);
        expect(cat.x).toBe(treeSpot(cat, "scratch")!.x);
      }
    });
    expect(scratched).toBe(true);
    expect(world.tree).not.toBeNull();
  });

  it("tape le pompon plusieurs fois", () => {
    const { cat } = catWithTree(() => "idle");
    let hits = 0;
    cat.onEvent = (e) => { if (e === "pompon") hits++; };
    cat.go("go_pompon");
    run(cat, 25);
    expect(hits).toBeGreaterThan(2);
  });

  it("le cerveau propose l'arbre seulement s'il est là et dégagé", () => {
    const { cat, world } = makeCat();
    cat.needs.boredom = 1;
    const count = () => Array.from({ length: 400 }, () => cat.brain(cat)).filter((s) => s.startsWith("go_") && s !== "go_climb").length;
    expect(count()).toBe(0);
    world.setTree(placeTree(AREA, "left", 4));
    expect(count()).toBeGreaterThan(40);
  });
});

describe("papillon", () => {
  const view = (cat: ReturnType<typeof makeCat>["cat"]) => ({
    x: cat.x + W / 2,
    headY: cat.y + 12 * 4,
    feet: cat.y + W,
    airborne: cat.surface === null,
    sleeping: cat.sleeping,
  });

  it("le chat le poursuit et bondit, le papillon finit par repartir", () => {
    const { cat, world } = makeCat(() => "idle");
    cat.needs.energy = 0.9;
    const f = new Butterfly(0, 500, seeded(3), 1, 30);
    world.butterfly = f;
    const seen = new Set<string>();
    run(cat, 60, () => {
      f.step(1 / 30, AREA, view(cat));
      if (f.done) world.butterfly = null;
      seen.add(cat.state.name);
    });
    expect(seen).toContain("chase_fly");
    expect(seen).toContain("pounce");
    expect(f.done).toBe(true);
  });

  it("en haut de l'arbre, il redescend pour le suivre au lieu de courir sur place au bord", () => {
    const { cat, world } = climbToTop();
    cat.brain = () => "idle";
    cat.needs.energy = 0.9;
    // Un papillon immobile, loin à gauche et plus haut que le chat.
    world.butterfly = new Butterfly(200, 100, seeded(1), 1, 999);
    const seen = new Set<string>();
    let stuck = 0;
    run(cat, 8, () => {
      seen.add(cat.state.name);
      const lv = cat.surface?.kind === "tree" ? cat.surface : null;
      if (cat.state.name === "chase_fly" && lv && cat.anim.tag === "run") stuck++;
      else stuck = 0;
      expect(stuck).toBeLessThan(60); // jamais plus de 2 s à courir sur une plateforme
    });
    expect(seen).toContain("tree_down");
    expect(cat.onFloor).toBe(true);
  });

  it("se pose sur la tête du chat endormi", () => {
    const { cat, world } = makeCat(() => "sleep");
    cat.go("sleep");
    const f = new Butterfly(200, 400, seeded(5), 1, 120);
    world.butterfly = f;
    let perched = false;
    run(cat, 60, () => {
      f.step(1 / 30, AREA, view(cat));
      if (f.perched) perched = true;
    });
    expect(perched).toBe(true);
    expect(cat.state.name).toBe("sleep");
  });
});
