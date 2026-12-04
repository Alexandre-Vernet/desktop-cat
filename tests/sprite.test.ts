import { describe, expect, it } from "vitest";
import { Animator, parseAseprite } from "../src/engine/sprite";
import { STATES } from "../src/cat/states";
import { anims } from "./helpers";

const set = parseAseprite({
  frames: [
    { frame: { x: 0, y: 0, w: 32, h: 32 }, duration: 100 },
    { frame: { x: 32, y: 0, w: 32, h: 32 }, duration: 200 },
  ],
  meta: { frameTags: [{ name: "a", from: 0, to: 1 }] },
});

describe("Animator", () => {
  it("boucle", () => {
    const a = new Animator(set);
    a.play("a");
    a.update(150);
    expect(a.index).toBe(1);
    a.update(200);
    expect(a.index).toBe(0);
    expect(a.done).toBe(false);
  });

  it("s'arrête sur la dernière frame sans boucle", () => {
    const a = new Animator(set);
    a.play("a", false);
    a.update(1000);
    expect(a.index).toBe(1);
    expect(a.done).toBe(true);
  });

  it("refuse une animation inconnue", () => {
    expect(() => new Animator(set).play("nope")).toThrow();
  });
});

describe("spritesheet", () => {
  it("contient l'animation de chaque état", () => {
    for (const s of Object.values(STATES)) expect(anims[s.animation], s.animation).toBeDefined();
  });
});
