import { describe, expect, it } from "vitest";
import { makeCat, run } from "./helpers";

const FLOOR = 1040 - 128;

describe("Cat", () => {
  it("apparaît posé au sol", () => {
    const { cat } = makeCat();
    expect(cat.y).toBe(FLOOR);
    expect(cat.state.name).toBe("idle");
  });

  it("marche et fait demi-tour aux bords sans sortir de l'écran", () => {
    const { cat } = makeCat(() => "walk");
    cat.go("walk");
    run(cat, 120, () => {
      expect(cat.x).toBeGreaterThanOrEqual(0);
      expect(cat.x).toBeLessThanOrEqual(1920 - 128);
      expect(cat.y).toBe(FLOOR);
    });
  });

  it("se couche, dort, puis se réveille et se rassoit", () => {
    const { cat } = makeCat(() => "lie_down");
    cat.go("lie_down");
    const seen = new Set<string>();
    run(cat, 200, () => seen.add(cat.state.name));
    for (const s of ["lie_down", "sleep", "wake_up", "idle"]) expect(seen).toContain(s);
  });

  it("une caresse fait ronronner et affiche un cœur", () => {
    const { cat } = makeCat(() => "idle");
    cat.pet();
    expect(cat.state.name).toBe("petted");
    expect(cat.heart).toBe(0);
    run(cat, 3);
    expect(cat.state.name).toBe("idle");
    expect(cat.heart).toBe(-1);
  });

  it("caresser un chat endormi le réveille", () => {
    const { cat } = makeCat();
    cat.go("sleep");
    cat.pet();
    expect(cat.state.name).toBe("wake_up");
  });

  it("drag → chute → atterrissage → assis", () => {
    const { cat } = makeCat(() => "idle");
    cat.startDrag();
    cat.dragTo(300, 100);
    run(cat, 0.5);
    expect(cat.state.name).toBe("dragged");
    expect(cat.y).toBe(100);

    cat.release();
    expect(cat.state.name).toBe("fall");
    run(cat, 1.5);
    expect(cat.y).toBe(FLOOR);
    expect(cat.x).toBe(300);
    expect(["land", "idle"]).toContain(cat.state.name);
    run(cat, 1);
    expect(cat.state.name).toBe("idle");
  });

  it("lâché hors de l'écran, il retombe sur l'écran le plus proche", () => {
    const { cat } = makeCat(() => "idle");
    cat.startDrag();
    cat.dragTo(2500, 2000);
    cat.release();
    run(cat, 2);
    expect(cat.y).toBe(FLOOR);
    expect(cat.x).toBeLessThanOrEqual(1920 - 128);
  });
});

describe("World multi-écrans", () => {
  it("le sol dépend de l'écran sous le chat", async () => {
    const { World } = await import("../src/world/screens");
    const w = new World(
      [
        { x: 0, y: 0, width: 1920, height: 1040, scale: 1 },
        { x: 1920, y: -200, width: 2560, height: 1400, scale: 1.5 },
      ],
      128,
      128,
    );
    expect(w.floorY(100, 500)).toBe(1040 - 128);
    expect(w.floorY(2500, 500)).toBe(1200 - 128);
    // Les deux écrans se touchent : il peut marcher de l'un à l'autre.
    expect(w.bounds(2500, 500)).toEqual({ min: 0, max: 1920 + 2560 - 128 });
  });
});
