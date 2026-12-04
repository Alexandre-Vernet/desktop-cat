import { describe, expect, it } from "vitest";
import { makeCat, run } from "./helpers";

const RIGHT_EDGE = 1920 - 128;

describe("mode panier « ne pas déranger »", () => {
  it("va dans le coin le plus proche (ici à droite) et y dort sans bouger", () => {
    const { cat } = makeCat();
    cat.x = 1500;
    cat.rest(600);
    expect(cat.state.name).toBe("go_basket");
    run(cat, 15);
    expect(cat.state.name).toBe("basket");
    expect(cat.x).toBe(RIGHT_EDGE);
    expect(cat.sleeping).toBe(true);

    // Ni le curseur, ni l'ennui, ni la faim ne le dérangent.
    cat.ctx.cursor = { x: cat.x - 50, y: cat.y + 10 };
    cat.needs.hunger = 0.95;
    run(cat, 300);
    expect(cat.state.name).toBe("basket");
    expect(cat.x).toBe(RIGHT_EDGE);
  });

  it("une caresse dans le panier : un cœur, mais il ne se réveille pas", () => {
    const { cat } = makeCat();
    cat.rest(600);
    run(cat, 15);
    cat.pet();
    expect(cat.state.name).toBe("basket");
    expect(cat.heart).toBe(0);
  });

  it("se réveille tout seul à la fin du temps", () => {
    const { cat } = makeCat(() => "idle");
    cat.rest(60);
    run(cat, 75);
    expect(cat.resting).toBe(false);
    expect(cat.state.name).not.toBe("basket");
  });

  it("« Sortir du panier » le réveille", () => {
    const { cat } = makeCat(() => "idle");
    cat.rest(600);
    run(cat, 15);
    cat.stopRest();
    cat.update(1 / 30);
    expect(cat.state.name).toBe("wake_up");
  });

  it("le nourrir le fait sortir du panier", () => {
    const { cat } = makeCat(() => "idle");
    cat.rest(600);
    run(cat, 15);
    cat.feed(500);
    expect(cat.resting).toBe(false);
    run(cat, 15);
    expect(cat.needs.hunger).toBeLessThan(0.01);
  });

  it("attrapé puis lâché, il retourne dans son panier", () => {
    const { cat } = makeCat();
    cat.rest(600);
    run(cat, 15);
    cat.startDrag();
    cat.dragTo(300, 200);
    cat.release();
    run(cat, 20);
    expect(cat.state.name).toBe("basket");
  });
});

describe("panier : coin le plus proche, écran ultra-large", () => {
  it("à gauche de l'écran → coin gauche", () => {
    const { cat } = makeCat();
    cat.x = 200;
    cat.rest(600);
    run(cat, 10);
    expect(cat.state.name).toBe("basket");
    expect(cat.x).toBe(0);
  });

  it("écran 5120 px : arrive au panier en moins de 9 s", async () => {
    const { World } = await import("../src/world/screens");
    const { cat } = makeCat();
    cat.world = new World([{ x: 0, y: 0, width: 5120, height: 1392, scale: 1 }], 128, 128);
    cat.spawn(2400);
    cat.rest(600);
    run(cat, 9);
    expect(cat.state.name).toBe("basket");
    expect(cat.x).toBe(0);
  });
});

describe("taille / DPI", () => {
  it("le sol suit la taille de la fenêtre", () => {
    const { cat, world } = makeCat(() => "idle");
    cat.resize(64, 64, 2);
    expect(world.winW).toBe(64);
    run(cat, 0.1);
    expect(cat.y).toBe(1040 - 64);
    expect(cat.state.name).not.toBe("fall");
  });
});
