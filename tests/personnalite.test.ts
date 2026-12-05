import { describe, expect, it } from "vitest";
import { nightBonus, utilityBrain } from "../src/cat/brain";
import { applyAbsence, defaultNeeds, tickNeeds } from "../src/cat/needs";
import { eatingSpot } from "../src/cat/states/goEat";
import { makeCat, run } from "./helpers";

const FLOOR = 1040 - 128;

describe("jauges", () => {
  it("dormir recharge l'énergie, marcher la vide", () => {
    const n = defaultNeeds();
    n.energy = 0.5;
    tickNeeds(n, "sleep", 60);
    expect(n.energy).toBeCloseTo(0.7, 2);
    tickNeeds(n, "walk", 60);
    expect(n.energy).toBeCloseTo(0.6, 2);
  });

  it("la faim monte avec le temps, reste dans [0, 1]", () => {
    const n = defaultNeeds();
    for (let i = 0; i < 1000; i++) tickNeeds(n, "idle", 60);
    expect(n.hunger).toBe(1);
    expect(n.energy).toBe(0);
    expect(n.mood).toBeGreaterThanOrEqual(0);
  });

  it("après deux jours d'absence : reposé mais affamé", () => {
    const n = defaultNeeds();
    applyAbsence(n, 2 * 24 * 3600);
    expect(n.hunger).toBe(1);
    expect(n.energy).toBe(1);
  });
});

describe("Utility AI", () => {
  const tally = (setup: (c: ReturnType<typeof makeCat>["cat"]) => void) => {
    const { cat } = makeCat(undefined, 3);
    setup(cat);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      const s = utilityBrain(cat);
      counts[s] = (counts[s] ?? 0) + 1;
    }
    return counts;
  };

  it("un chat fatigué dort plus qu'un chat en forme", () => {
    const tired = tally((c) => { c.needs.energy = 0.1; });
    const fit = tally((c) => { c.needs.energy = 1; });
    expect(tired.lie_down).toBeGreaterThan(fit.lie_down * 2);
  });

  it("il dort beaucoup plus quand l'utilisateur est absent", () => {
    const here = tally(() => {});
    const away = tally((c) => { c.ctx.userIdle = 600; });
    expect(away.lie_down).toBeGreaterThan(here.lie_down * 1.5);
    expect(away.run ?? 0).toBe(0);
  });

  it("le soir et la nuit, il est plus endormi", () => {
    expect(nightBonus(23)).toBeGreaterThan(nightBonus(10));
    expect(nightBonus(3)).toBeGreaterThan(nightBonus(20));
  });

  it("affamé, il miaule ; rassasié, jamais", () => {
    expect(tally((c) => { c.needs.hunger = 0.95; }).meow).toBeGreaterThan(100);
    expect(tally((c) => { c.needs.hunger = 0.1; }).meow ?? 0).toBe(0);
  });

  it("une gamelle passe avant tout", () => {
    expect(tally((c) => { c.food = { x: 100 }; })).toEqual({ go_eat: 2000 });
  });
});

describe("repas", () => {
  it("court à la gamelle, museau au-dessus, mange, puis fait sa toilette", () => {
    const { cat } = makeCat(() => "idle");
    cat.needs.hunger = 0.9;
    let ate = 0;
    cat.onEvent = (e) => { if (e === "ate") ate++; };
    cat.feed(1500);
    expect(cat.state.name).toBe("go_eat");

    run(cat, 10);
    expect(ate).toBe(1);
    expect(cat.food).toBeNull();
    expect(cat.needs.hunger).toBeLessThan(0.01);
    // Le museau (colonne 24 du sprite, ×4 px) est au-dessus de la gamelle.
    expect(cat.x + 24 * 4).toBe(1500);
    expect(cat.dir).toBe(1);
  });

  it("gamelle à gauche : il se tourne vers elle", () => {
    const { cat } = makeCat();
    const spot = eatingSpot(cat, 200);
    expect(spot.dir).toBe(-1);
    expect(spot.x + (32 - 24) * 4).toBe(200);
  });

  it("le sortir de son sommeil pour manger", () => {
    const { cat } = makeCat(() => "idle");
    cat.go("sleep");
    cat.feed(400);
    expect(cat.state.name).toBe("wake_up");
    run(cat, 5);
    expect(["go_eat", "eat"]).toContain(cat.state.name);
  });
});

describe("interactions", () => {
  it("trop de caresses → coup de patte, l'humeur baisse", () => {
    const { cat } = makeCat(() => "idle");
    const mood0 = cat.needs.mood;
    for (let i = 0; i < 4; i++) { cat.pet(); run(cat, 0.5); }
    expect(cat.state.name).toBe("petted");
    cat.pet();
    expect(cat.state.name).toBe("angry");
    expect(cat.needs.mood).toBeLessThan(mood0 + 4 * 0.08);
  });

  it("regarde le curseur qui passe près de lui, puis l'ignore un moment", () => {
    const { cat } = makeCat(() => "idle");
    cat.ctx.cursor = { x: cat.x + 200, y: FLOOR + 20 };
    cat.dir = -1;
    cat.update(1 / 30);
    expect(cat.state.name).toBe("look");
    expect(cat.dir).toBe(1);
    cat.go("idle");
    cat.update(1 / 30);
    expect(cat.state.name).toBe("idle"); // délai avant de regarder à nouveau
  });

  it("ne regarde pas un curseur lointain", () => {
    const { cat } = makeCat(() => "idle");
    cat.ctx.cursor = { x: cat.x + 1000, y: 100 };
    run(cat, 1);
    expect(cat.state.name).not.toBe("look");
  });

  it("continue de dormir tant que l'utilisateur est absent", () => {
    const { cat } = makeCat(() => "idle");
    cat.needs.energy = 1;
    cat.ctx.userIdle = 1200;
    cat.go("sleep");
    run(cat, 400);
    expect(cat.state.name).toBe("sleep");
    cat.ctx.userIdle = 0;
    run(cat, 60);
    expect(cat.state.name).not.toBe("sleep");
  });
});
