import { describe, expect, it } from "vitest";
import { PAW_REACH } from "../src/cat/states/chaseBall";
import { Ball } from "../src/world/ball";
import { World } from "../src/world/screens";
import { makeCat } from "./helpers";

const FLOOR = 1040;
const R = 22; // rayon : 5,5 px du sprite × 4

const world = () => new World([{ x: 0, y: 0, width: 1920, height: 1040, scale: 1 }], 128, 128);

function sim(b: Ball, w: World, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds; t += 1 / 30) {
    b.step(1 / 30, w);
    each?.();
  }
}

describe("pelote : physique", () => {
  it("tombe, rebondit de moins en moins, puis se pose au sol", () => {
    const w = world();
    const b = new Ball(500, 100, R);
    let bounces = 0;
    let wasFalling = false;
    sim(b, w, 6, () => {
      if (b.vy > 0) wasFalling = true;
      if (wasFalling && b.vy < 0) { bounces++; wasFalling = false; }
    });
    expect(bounces).toBeGreaterThanOrEqual(2);
    expect(b.bottom).toBe(FLOOR);
    expect(b.surface?.kind).toBe("floor");
    expect(b.moving).toBe(false);
  });

  it("roule puis s'arrête", () => {
    const w = world();
    const b = new Ball(500, FLOOR - R, R);
    sim(b, w, 0.1);
    b.kick(600, 0);
    sim(b, w, 0.2);
    expect(b.moving).toBe(true);
    sim(b, w, 5);
    expect(b.moving).toBe(false);
    expect(b.x).toBeGreaterThan(900);
    expect(b.angle).toBeGreaterThan(10); // elle a tourné en roulant
  });

  it("rebondit sur les bords de l'écran", () => {
    const w = world();
    const b = new Ball(1900, FLOOR - R, R);
    b.kick(1500, -100);
    sim(b, w, 3);
    expect(b.x).toBeLessThanOrEqual(1920 - R);
    expect(b.x).toBeGreaterThan(0);
  });

  it("roule jusqu'au bout d'une fenêtre et tombe", () => {
    const w = world();
    w.setWindows([{ id: 1, x: 600, y: 500, w: 400, h: 400 }]);
    const b = new Ball(700, 300, R);
    sim(b, w, 2);
    expect(b.bottom).toBe(500);
    b.kick(500, 0);
    sim(b, w, 4);
    expect(b.bottom).toBe(FLOOR);
  });

  it("lancée par l'utilisateur, elle garde son élan", () => {
    const w = world();
    const b = new Ball(500, 500, R);
    b.grab();
    sim(b, w, 1 / 30);
    b.holdAt(540, 480);
    sim(b, w, 1 / 30);
    b.holdAt(580, 460);
    b.release();
    expect(b.vx).toBeGreaterThan(0);
    expect(b.vy).toBeLessThan(0);
    sim(b, w, 1);
    expect(b.x).toBeGreaterThan(700);
  });

  it("tenue, elle ne tombe pas", () => {
    const w = world();
    const b = new Ball(500, 300, R);
    b.grab();
    sim(b, w, 2);
    expect(b.y).toBe(300);
  });
});

describe("le chat et la pelote", () => {
  function setup() {
    const { cat, world } = makeCat(() => "idle");
    cat.needs.energy = 0.9;
    const b = new Ball(1400, FLOOR - R, R);
    world.ball = b;
    const step = (seconds: number, each?: () => void) => {
      for (let t = 0; t < seconds; t += 1 / 30) {
        b.step(1 / 30, world);
        cat.update(1 / 30);
        each?.();
      }
    };
    return { cat, b, world, step };
  }

  it("une pelote qui roule attire son attention ; il la rejoint et la frappe", () => {
    const { cat, b, step } = setup();
    let swats = 0;
    cat.onEvent = (e) => { if (e === "swat") swats++; };
    b.kick(-200, 0);
    step(10);
    expect(swats).toBeGreaterThan(0);
  });

  it("le coup de patte envoie la pelote dans la direction où il regarde", () => {
    const { cat, b } = setup();
    cat.x = b.x - PAW_REACH * 4 - 64;
    cat.dir = 1;
    cat.go("swat");
    expect(b.vx).toBeGreaterThan(0);
    expect(b.vy).toBeLessThan(0);
  });

  it("une pelote immobile ne le réveille pas", () => {
    const { cat, step } = setup();
    cat.go("sleep");
    step(5);
    expect(cat.state.name).toBe("sleep");
  });

  it("on la fait pendre au-dessus de lui : il bondit", () => {
    const { cat, b, step } = setup();
    b.grab();
    b.holdAt(cat.x + 64 + 10, FLOOR - 200);
    cat.go("chase_ball");
    const seen = new Set<string>();
    step(2, () => seen.add(cat.state.name));
    expect(seen).toContain("pounce");
  });

  it("finit par s'en lasser, et ne revient pas tout de suite", () => {
    const { cat, b, step } = setup();
    b.kick(-200, 0);
    let stopped = false;
    step(120, () => {
      if (!stopped && cat.state.name === "idle" && !cat.ballAvailable) stopped = true;
    });
    expect(stopped).toBe(true);
  });
});
