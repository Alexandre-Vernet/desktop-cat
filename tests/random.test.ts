import { describe, expect, it } from "vitest";
import { seeded, weightedPick } from "../src/engine/random";

describe("weightedPick", () => {
  it("respecte grossièrement les poids", () => {
    const rng = seeded(1);
    const counts = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 10000; i++) counts[weightedPick(rng, { a: 1, b: 3, c: 0 })]++;
    expect(counts.c).toBe(0);
    expect(counts.b / counts.a).toBeGreaterThan(2.5);
    expect(counts.b / counts.a).toBeLessThan(3.5);
  });

  it("est reproductible avec une graine", () => {
    const pick = (s: number) => Array.from({ length: 20 }, ((r) => () => weightedPick(r, { x: 1, y: 1 }))(seeded(s)));
    expect(pick(7)).toEqual(pick(7));
  });
});
