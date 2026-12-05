import { describe, expect, it } from "vitest";
import type { Brain } from "../src/cat/brain";
import { Cat } from "../src/cat/Cat";
import { BASE, COATS, recolor } from "../src/coats";
import { seeded } from "../src/engine/random";
import { World, type WinRect } from "../src/world/screens";
import { anims, makeCat, run } from "./helpers";

const FLOOR = 1040; // haut de la barre des tâches (écran 1920×1040 + 40)
const W = 128;

/** Une fenêtre « classique » : bord supérieur à y = 500, de x = 600 à 1400. */
const WIN: WinRect = { id: 1, x: 600, y: 500, w: 800, h: 400 };

describe("plateformes", () => {
  it("le bord d'une fenêtre devient une surface", () => {
    const w = new World([{ x: 0, y: 0, width: 1920, height: 1040, scale: 1 }], W, W);
    w.setWindows([WIN]);
    const s = w.surfaces.find((s) => s.kind === "window")!;
    expect(s).toMatchObject({ x1: 600, x2: 1400, top: 500, realLeft: true, realRight: true });
  });

  it("une fenêtre au premier plan masque une partie du bord", () => {
    const w = new World([{ x: 0, y: 0, width: 1920, height: 1040, scale: 1 }], W, W);
    const front: WinRect = { id: 2, x: 900, y: 300, w: 300, h: 600 }; // recouvre x ∈ [900, 1200] à y = 500
    w.setWindows([front, WIN]);
    const segs = w.surfaces.filter((s) => s.id.startsWith("win:1:")).map((s) => [s.x1, s.x2, s.realLeft, s.realRight]);
    expect(segs).toEqual([[600, 900, true, false], [1200, 1400, false, true]]);
  });

  it("ignore les fenêtres maximisées (pas de place au-dessus) et les bords trop étroits", () => {
    const w = new World([{ x: 0, y: 0, width: 1920, height: 1040, scale: 1 }], W, W);
    w.setWindows([{ id: 3, x: 0, y: 0, w: 1920, h: 1040 }, { id: 4, x: 100, y: 600, w: 60, h: 200 }]);
    expect(w.surfaces.filter((s) => s.kind === "window")).toEqual([]);
  });
});

function catWithWindow(brain: Brain = () => "idle") {
  const { cat, world } = makeCat(brain);
  world.setWindows([WIN]);
  return { cat, world };
}

describe("marcher sur les fenêtres", () => {
  it("lâché au-dessus d'une fenêtre, il atterrit sur son bord", () => {
    const { cat } = catWithWindow();
    cat.startDrag();
    cat.dragTo(900, 200);
    cat.release();
    run(cat, 2);
    expect(cat.y + W).toBe(500);
    expect(cat.surface?.kind).toBe("window");
    expect(cat.state.name).toBe("idle");
  });

  it("la fenêtre se ferme sous lui : il tombe au sol", () => {
    const { cat, world } = catWithWindow();
    cat.startDrag();
    cat.dragTo(900, 200);
    cat.release();
    run(cat, 2);
    world.setWindows([]);
    cat.update(1 / 30);
    expect(cat.state.name).toBe("fall");
    run(cat, 2);
    expect(cat.y + W).toBe(FLOOR);
    expect(cat.onFloor).toBe(true);
  });

  it("la fenêtre est déplacée : il tombe", () => {
    const { cat, world } = catWithWindow();
    cat.startDrag();
    cat.dragTo(900, 200);
    cat.release();
    run(cat, 2);
    world.setWindows([{ ...WIN, y: 420 }]); // remontée de 80 px
    cat.update(1 / 30);
    expect(cat.state.name).toBe("fall");
  });

  it("il se promène sur le bord sans en sortir (ou en saute)", () => {
    const { cat } = catWithWindow(() => "walk");
    cat.startDrag();
    cat.dragTo(900, 200);
    cat.release();
    run(cat, 2);
    cat.go("walk");
    let jumped = false;
    run(cat, 60, () => {
      if (cat.surface?.kind === "window") {
        const cx = cat.x + W / 2;
        expect(cx).toBeGreaterThanOrEqual(600);
        expect(cx).toBeLessThanOrEqual(1400);
      }
      if (cat.state.name === "fall") jumped = true;
    });
    // Sur 60 s de marche, il finit presque toujours par sauter en bas.
    expect(jumped).toBe(true);
    expect(cat.onFloor).toBe(true);
  });

  it("lancé, il garde son élan", () => {
    const { cat } = makeCat(() => "idle");
    cat.startDrag();
    cat.dragTo(800, 300);
    cat.update(1 / 30);
    cat.dragTo(830, 290); // la souris va vers la droite
    cat.update(1 / 30);
    cat.release();
    expect(cat.vx).toBeGreaterThan(0);
    run(cat, 2);
    expect(cat.x).toBeGreaterThan(850);
    expect(cat.onFloor).toBe(true);
  });
});

describe("escalade", () => {
  it("va au pied de la fenêtre, grimpe et se hisse sur le bord", () => {
    const { cat } = catWithWindow();
    cat.x = 200;
    cat.update(1 / 30);
    cat.go("go_climb");
    expect(cat.climbing).not.toBeNull();
    const seen = new Set<string>();
    run(cat, 30, () => seen.add(cat.state.name));
    expect(seen).toContain("climb");
    expect(cat.surface?.kind).toBe("window");
    expect(cat.y + W).toBe(500);
  });

  it("la fenêtre disparaît pendant l'escalade : il lâche prise", () => {
    const { cat, world } = catWithWindow();
    cat.x = 200;
    cat.update(1 / 30);
    cat.go("go_climb");
    run(cat, 30, () => {
      if (cat.state.name === "climb" && cat.y < 700) world.setWindows([]);
    });
    expect(cat.onFloor).toBe(true);
  });

  it("le cerveau propose l'escalade seulement s'il y a une fenêtre à portée", () => {
    const { cat, world } = makeCat();
    cat.needs.energy = 1;
    cat.needs.boredom = 1;
    const count = () => Array.from({ length: 500 }, () => cat.brain(cat)).filter((s) => s === "go_climb").length;
    expect(count()).toBe(0);
    world.setWindows([WIN]);
    expect(count()).toBeGreaterThan(30);
  });
});

describe("mode laser", () => {
  it("court vers le curseur, bondit quand il est au-dessus, puis s'arrête à la fin", () => {
    const { cat } = makeCat();
    let ended = 0;
    cat.onEvent = (e) => { if (e === "play_end") ended++; };
    cat.play(10);
    expect(cat.state.name).toBe("chase");

    cat.ctx.cursor = { x: 1500, y: FLOOR - 10 };
    run(cat, 4);
    expect(Math.abs(cat.x + W / 2 - 1500)).toBeLessThan(20);

    cat.ctx.cursor = { x: 1500, y: FLOOR - 250 };
    const seen = new Set<string>();
    run(cat, 3, () => seen.add(cat.state.name));
    expect(seen).toContain("pounce");

    run(cat, 5);
    expect(ended).toBe(1);
    expect(cat.playing).toBe(false);
  });

  it("épuisé, il arrête de jouer", () => {
    const { cat } = makeCat();
    cat.needs.energy = 0.1;
    cat.play(60);
    cat.ctx.cursor = { x: 100, y: FLOOR };
    run(cat, 0.2);
    expect(cat.playing).toBe(false);
  });
});

describe("plusieurs écrans", () => {
  const twoScreens = (secondHeight: number) => {
    const world = new World(
      [
        { x: 0, y: 0, width: 1920, height: 1040, scale: 1 },
        { x: 1920, y: 0, width: 1920, height: secondHeight, scale: 1 },
      ],
      W,
      W,
    );
    const cat = new Cat(world, anims, seeded(1), 1, () => "walk");
    cat.spawn(1700);
    return { cat, world };
  };

  it("passe d'un écran à l'autre en marchant", () => {
    const { cat } = twoScreens(1040);
    cat.dir = 1;
    cat.go("walk");
    cat.dir = 1;
    run(cat, 8);
    expect(cat.x).toBeGreaterThan(1920);
  });

  it("si le sol de l'écran voisin est plus bas, il y tombe", () => {
    const { cat } = twoScreens(1300);
    const seen = new Set<string>();
    cat.go("walk");
    cat.dir = 1;
    run(cat, 10, () => {
      seen.add(cat.state.name);
      if (cat.state.name === "walk") cat.dir = 1;
    });
    expect(seen).toContain("fall");
    expect(cat.y + W).toBe(1300);
  });
});

describe("pelages", () => {
  it("remplace les couleurs de la palette, laisse les autres", () => {
    const pink = [242, 154, 160, 255];
    const data = new Uint8ClampedArray([...BASE.fur, 255, ...BASE.outline, 255, ...pink, 0, 0, 0, 0]);
    recolor(data, BASE, COATS.noir);
    expect([...data.slice(0, 3)]).toEqual(COATS.noir.fur);
    expect([...data.slice(4, 7)]).toEqual(COATS.noir.outline);
    expect([...data.slice(8, 12)]).toEqual(pink);
  });
});
