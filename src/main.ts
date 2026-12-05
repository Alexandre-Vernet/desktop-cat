// Bootstrap : relie le chat (logique pure) au système (Tauri), au rendu (Canvas) et aux sons.
import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen } from "@tauri-apps/api/event";
import { Menu, PredefinedMenuItem } from "@tauri-apps/api/menu";
import { PhysicalPosition, PhysicalSize, Window, getCurrentWindow } from "@tauri-apps/api/window";
import sheetUrl from "../assets/sprites/cat.png";
import sheetJson from "../assets/sprites/cat.json";
import type { BowlState } from "./bowl";
import type { BubbleState } from "./bubble";
import type { FlyState } from "./butterfly";
import { Cat } from "./cat/Cat";
import { applyAbsence } from "./cat/needs";
import { COATS, DEFAULT_COAT, coatedSheet } from "./coats";
import { drawEffects } from "./effects";
import { attachInput } from "./engine/input";
import { startLoop } from "./engine/loop";
import { between } from "./engine/random";
import { loadImage, parseAseprite, type AsepriteJson, type Rect } from "./engine/sprite";
import { openSettings } from "./settings";
import { Sounds } from "./sound";
import { getCursorPos, getIdleSeconds, getWindowsRects, getWorkAreas, moveWindow } from "./system/bridge";
import { Ball } from "./world/ball";
import { Butterfly, FLY_COLORS } from "./world/butterfly";
import { World, type WorkArea } from "./world/screens";
import { TREE_H, TREE_W, placeTree, type TreeSide } from "./world/tree";

const CELL = 32; // taille d'une frame du chat, en pixels du sprite
const BOWL_W = 16; // taille de la gamelle, en pixels du sprite
const BOWL_H = 8;
const REST_SECONDS = 30 * 60;
const PLAY_SECONDS = 60;
const LASER_SIZE = 32; // fenêtre du point laser, en pixels logiques
const TOY_CELL = 12; // pelote, en pixels du sprite
const TOY_RADIUS = 5.5;
const SCALES = [2, 3, 4];
const TREES: TreeSide[] = ["left", "right", "off"];
const FLY_W = 9; // papillon, en pixels du sprite
const FLY_H = 7;
/** Un papillon passe toutes les … minutes (le premier plus tôt en développement, pour le voir). */
const FLY_EVERY: [number, number] = [8 * 60, 20 * 60];

/** Journal de debug, en mode dev uniquement. */
const debug = (line: string) => {
  if (import.meta.env.DEV) void invoke("debug_log", { line }).catch(() => {});
};

const win = getCurrentWindow();

/** Fenêtre annexe par son label. Au lancement, Tauri crée les fenêtres de la config une par une :
 *  celle du chat peut démarrer avant que les dernières existent, d'où quelques essais. */
async function annex(label: string): Promise<Window | null> {
  for (let i = 0; i < 50; i++) {
    const w = await Window.getByLabel(label);
    if (w) return w;
    await new Promise((r) => setTimeout(r, 100));
  }
  debug(`fenêtre « ${label} » introuvable`);
  return null;
}
const canvas = document.getElementById("cat") as HTMLCanvasElement;
const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

// Un pixel du sprite = PX pixels physiques = taille choisie × échelle DPI de l'écran.
let dpr = window.devicePixelRatio;
let PX = Math.round(4 * dpr);

async function boot() {
  const [img, areas, size, settings, bowlWin, laserWin, toyWin, treeWin, flyWin, bubbleWin] = await Promise.all([
    loadImage(sheetUrl),
    getWorkAreas(),
    win.outerSize(),
    openSettings(),
    annex("bowl"),
    annex("laser"),
    annex("toy"),
    annex("tree"),
    annex("butterfly"),
    annex("bubble"),
  ]);
  const saved = settings.data;
  if (!SCALES.includes(saved.scale)) saved.scale = 4;
  if (!COATS[saved.coat]) saved.coat = DEFAULT_COAT;
  if (!TREES.includes(saved.tree)) saved.tree = "right";
  let sheet = coatedSheet(img, saved.coat);
  const world = new World(areas, size.width, size.height, PX);
  const anims = parseAseprite(sheetJson as AsepriteJson);
  const cat = new Cat(world, anims, Math.random, dpr);

  // Ce qui s'est passé depuis la dernière fois.
  cat.needs = saved.needs;
  if (saved.lastSeen) applyAbsence(cat.needs, (Date.now() - Date.parse(saved.lastSeen)) / 1000);
  const primary = areas[0];
  cat.spawn(saved.x ?? primary.x + primary.width / 2 - size.width / 2);

  // --- Rendu -----------------------------------------------------------------------
  const render = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    const layer = (r: Rect) => ctx.drawImage(sheet, r.x, r.y, r.w, r.h, 0, 0, CELL * PX, CELL * PX);
    ctx.save();
    if (cat.dir === -1) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    // Dans le lit de l'arbre, pas besoin du panier.
    const inBasket = cat.state.name === "basket" && cat.surface?.kind !== "tree";
    if (inBasket) layer(anims.basket_back.rects[0]);
    layer(cat.anim.rect);
    if (inBasket) layer(anims.basket_front.rects[0]);
    ctx.restore();
    drawEffects(ctx, PX, cat);
  };

  // --- Taille & DPI : la fenêtre fait toujours 32 × PX pixels physiques ------------
  const applyScale = async () => {
    dpr = window.devicePixelRatio;
    PX = Math.round(saved.scale * dpr);
    canvas.width = canvas.height = CELL * PX;
    canvas.style.width = canvas.style.height = `${(CELL * PX) / dpr}px`;
    await win.setSize(new PhysicalSize(CELL * PX, CELL * PX));
    cat.resize(CELL * PX, CELL * PX, PX);
    cat.unit = dpr;
    await bowlWin?.setSize(new PhysicalSize(BOWL_W * PX, BOWL_H * PX));
    await toyWin?.setSize(new PhysicalSize(TOY_CELL * PX, TOY_CELL * PX));
    await flyWin?.setSize(new PhysicalSize(FLY_W * PX, FLY_H * PX));
    await applyTree();
    if (world.ball) {
      world.ball.r = TOY_RADIUS * PX;
      world.ball.unit = dpr;
    }
    render();
  };
  // Le chat passe sur un écran avec une autre mise à l'échelle (125 %, 150 %…).
  await win.onScaleChanged(() => void applyScale());

  // --- Sons ------------------------------------------------------------------------
  const sounds = new Sounds();
  sounds.setEnabled(saved.sound);
  sounds.volume = saved.volume;
  cat.onStateChange = (from, to) => {
    debug(`${from} → ${to}  x=${Math.round(cat.x)} y=${Math.round(cat.y)} surface=${cat.surface?.id ?? "-"}`);
    if (to === "petted") sounds.startPurr();
    else if (from === "petted") sounds.stopPurr();
    if (to === "meow") sounds.meow();
    if (to === "angry") sounds.hiss();
  };
  let scratchClock = 0;
  let crunchClock = 0;

  // --- Systray ---------------------------------------------------------------------
  const syncTray = () => {
    const pct = (v: number) => `${Math.round(v * 100)} %`;
    const n = cat.needs;
    const tooltip =
      `Pixel ${cat.resting ? "est dans son panier" : cat.moodText}\n` +
      `Énergie ${pct(n.energy)} · Faim ${pct(n.hunger)}\n` +
      `Humeur ${pct(n.mood)} · Ennui ${pct(n.boredom)}`;
    return invoke("set_tray_state", {
      sound: saved.sound,
      scale: saved.scale,
      resting: cat.resting,
      playing: cat.playing,
      ball: world.ball !== null,
      coat: saved.coat,
      tree: saved.tree,
      tooltip,
    }).catch(console.error);
  };
  const setSound = (on: boolean) => {
    saved.sound = on;
    sounds.setEnabled(on);
    void syncTray();
    void settings.save();
  };
  const toggleRest = () => {
    debug(`toggleRest (resting=${cat.resting}, state=${cat.state.name})`);
    if (cat.resting) cat.stopRest();
    else cat.rest(REST_SECONDS);
    void syncTray();
  };
  const hide = () => invoke("set_user_hidden", { hidden: true });
  const togglePlay = async () => {
    if (cat.playing) cat.stopPlay();
    else {
      cat.play(PLAY_SECONDS);
      await laserWin?.show();
    }
    void syncTray();
  };
  // Les fenêtres transparentes WebView2 peuvent réapparaître vides si elles ont été dessinées
  // pendant qu'elles étaient cachées : on les affiche D'ABORD, puis on leur redemande un dessin
  // (tout de suite, et encore un peu plus tard, le temps que la fenêtre soit vraiment à l'écran).
  const redrawSoon = (redraw: () => Promise<unknown>) => {
    void redraw();
    window.setTimeout(() => void redraw(), 120);
  };
  const showToy = async () => {
    await toyWin?.show();
    redrawSoon(() => emitTo("toy", "toy:draw"));
  };
  const showBowl = async (full: boolean) => {
    await bowlWin?.show();
    redrawSoon(() => emitTo<BowlState>("bowl", "bowl:state", { full }));
  };

  // --- Arbre à chat ---------------------------------------------------------------
  // Posé sur le bureau de l'écran principal, derrière toutes les fenêtres.
  const primaryArea = (): WorkArea =>
    world.areas.find((a) => a.x <= 0 && a.x + a.width > 0 && a.y <= 0 && a.y + a.height > 0) ?? world.areas[0];
  let treeKey = "";
  const applyTree = async () => {
    if (!treeWin) return;
    if (saved.tree === "off") {
      treeKey = "off";
      world.setTree(null);
      await treeWin.hide();
      return;
    }
    const place = placeTree(primaryArea(), saved.tree, PX);
    const key = `${place.x},${place.y},${place.px}`;
    if (key === treeKey) return;
    treeKey = key;
    world.setTree(place);
    await treeWin.setSize(new PhysicalSize(TREE_W * PX, TREE_H * PX));
    await treeWin.setPosition(new PhysicalPosition(place.x, place.y));
    if (visible) await showTree();
  };
  const showTree = async () => {
    if (!treeWin || saved.tree === "off") return;
    await treeWin.show();
    await invoke("tree_to_desktop");
    redrawSoon(() => emitTo("tree", "tree:draw"));
  };
  const setTree = async (side: string) => {
    if (!TREES.includes(side as TreeSide)) return;
    saved.tree = side as TreeSide;
    treeKey = "";
    await applyTree();
    void syncTray();
    void settings.save();
  };

  // --- Papillon --------------------------------------------------------------------
  let nextFlyAt = performance.now() / 1000 + (import.meta.env.DEV ? 20 : between(Math.random, ...FLY_EVERY));
  let flyPos = { x: NaN, y: NaN };
  let flyState = "";
  const flyView = () => {
    const px = world.px;
    // Sa tête : à droite quand il est tourné vers la droite ; plus bas quand il dort enroulé.
    const head = cat.sleeping ? (cat.dir === 1 ? 21 : 10) : 16;
    return {
      x: cat.x + head * px,
      headY: cat.y + (cat.sleeping ? 21 : 11) * px,
      feet: cat.y + world.winH,
      airborne: cat.surface === null,
      sleeping: cat.sleeping,
    };
  };
  const spawnFly = async () => {
    const area = world.areaOf(cat.x, cat.y);
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side < 0 ? area.x - 30 * dpr : area.x + area.width + 30 * dpr;
    const f = new Butterfly(x, area.y + area.height * between(Math.random, 0.3, 0.6), Math.random, dpr);
    world.butterfly = f;
    flyPos = { x: NaN, y: NaN };
    flyState = "";
    const colors = FLY_COLORS[Math.floor(Math.random() * FLY_COLORS.length)];
    await emitTo<FlyState>("butterfly", "fly:state", { perched: false, colors });
    flyColors = colors;
    await placeFly(f);
    await flyWin?.show();
    debug(`papillon en x=${Math.round(x)}`);
  };
  let flyColors = FLY_COLORS[0];
  const placeFly = async (f: Butterfly) => {
    const p = { x: Math.round(f.x - (FLY_W * PX) / 2), y: Math.round(f.y - (FLY_H * PX) / 2) };
    if (p.x !== flyPos.x || p.y !== flyPos.y) {
      flyPos = p;
      await flyWin?.setPosition(new PhysicalPosition(p.x, p.y));
    }
    const st = String(f.perched);
    if (st !== flyState) {
      flyState = st;
      await emitTo<FlyState>("butterfly", "fly:state", { perched: f.perched, colors: flyColors });
    }
  };
  const flyStep = async (dt: number) => {
    const f = world.butterfly;
    if (!f) {
      if (performance.now() / 1000 >= nextFlyAt && !cat.calm) await spawnFly();
      return;
    }
    f.step(dt, world.areaOf(cat.x, cat.y), flyView());
    if (f.done) {
      world.butterfly = null;
      nextFlyAt = performance.now() / 1000 + between(Math.random, ...FLY_EVERY);
      await flyWin?.hide();
      return;
    }
    await placeFly(f);
  };

  // --- Bulle d'accueil --------------------------------------------------------------
  let bubbleOpen = false;
  let bubblePos = { x: NaN, y: NaN };
  let bubbleSize = { width: 0, height: 0 };
  const placeBubble = async () => {
    if (!bubbleWin) return;
    const area = world.areaOf(cat.x, cat.y);
    const catCenter = cat.x + world.winW / 2;
    const x = Math.round(Math.min(Math.max(catCenter - bubbleSize.width / 2, area.x + 4), area.x + area.width - bubbleSize.width - 4));
    const y = Math.round(Math.max(cat.y + 10 * PX - bubbleSize.height, area.y + 4));
    if (x === bubblePos.x && y === bubblePos.y) return;
    bubblePos = { x, y };
    await bubbleWin.setPosition(new PhysicalPosition(x, y));
    await emitTo<BubbleState>("bubble", "bubble:state", { shortcut, tail: ((catCenter - x) / bubbleSize.width) * 100 });
  };
  const showBubble = async () => {
    if (!bubbleWin) return;
    bubbleSize = await bubbleWin.outerSize();
    bubbleOpen = true;
    cat.calm = true;
    bubblePos = { x: NaN, y: NaN };
    await placeBubble();
    await bubbleWin.show();
    redrawSoon(() => emitTo<BubbleState>("bubble", "bubble:state", {
      shortcut,
      tail: ((cat.x + world.winW / 2 - bubblePos.x) / bubbleSize.width) * 100,
    }));
  };
  const closeBubble = async () => {
    bubbleOpen = false;
    cat.calm = false;
    await bubbleWin?.hide();
    if (!saved.welcomed) {
      saved.welcomed = true;
      void settings.save();
    }
  };

  // --- Pelote ---------------------------------------------------------------------
  let toyGrab = { dx: 0, dy: 0 };
  let toyIgnoring = false;
  let toyPos = { x: NaN, y: NaN };
  const placeToy = async (b: Ball) => {
    const half = (TOY_CELL * PX) / 2;
    const p = { x: Math.round(b.x - half), y: Math.round(b.y - half) };
    if (p.x === toyPos.x && p.y === toyPos.y) return;
    toyPos = p;
    await toyWin?.setPosition(new PhysicalPosition(p.x, p.y));
  };
  const toggleBall = async () => {
    if (world.ball) {
      world.ball = null;
      await toyWin?.hide();
    } else {
      // Elle tombe du ciel, un peu à côté de lui, et roule vers lui.
      const area = world.areaOf(cat.x, cat.y);
      const catCenter = cat.x + world.winW / 2;
      const side = cat.rng() < 0.5 ? -1 : 1;
      const r = TOY_RADIUS * PX;
      let x = catCenter + side * between(cat.rng, 250, 500) * dpr;
      x = Math.min(Math.max(x, area.x + r), area.x + area.width - r);
      const ball = new Ball(x, area.y + area.height * 0.35, r, dpr);
      ball.kick(-side * between(cat.rng, 100, 300) * dpr, 0);
      world.ball = ball;
      toyPos = { x: NaN, y: NaN };
      await placeToy(ball);
      await toyWin?.setIgnoreCursorEvents(false);
      toyIgnoring = false;
      await showToy();
      debug(`pelote lancée en x=${Math.round(x)} (écran ${area.x},${area.y} ${area.width}×${area.height})`);
    }
    void syncTray();
  };

  const setCoat = (coat: string) => {
    if (!COATS[coat]) return;
    saved.coat = coat;
    sheet = coatedSheet(img, coat);
    render();
    void syncTray();
    void settings.save();
  };
  let shortcut: string | null = null; // raccourci global retenu par Rust

  // --- Gamelle ---------------------------------------------------------------------
  let bowlHideTimer: number | undefined;

  const feed = async () => {
    if (cat.food || !bowlWin) return;
    clearTimeout(bowlHideTimer);
    const area = world.areaOf(cat.x, cat.y);
    const bowl = { width: BOWL_W * PX, height: BOWL_H * PX };
    const half = bowl.width / 2;
    const catCenter = cat.x + world.winW / 2;
    const side = cat.rng() < 0.5 ? -1 : 1;
    const dist = between(cat.rng, 250, 600) * dpr;
    const clampX = (c: number) => Math.min(Math.max(c, area.x + half), area.x + area.width - half);
    let center = clampX(catCenter + side * dist);
    if (Math.abs(center - catCenter) < 150 * dpr) center = clampX(catCenter - side * dist);

    await bowlWin.setPosition(
      new PhysicalPosition(Math.round(center - half), area.y + area.height - bowl.height),
    );
    await showBowl(true);
    cat.feed(center);
    void syncTray();
  };

  cat.onEvent = async (e) => {
    if (e === "swat") return sounds.pat();
    if (e === "pompon") {
      // Le coup de patte part un peu après le début de l'animation.
      window.setTimeout(() => {
        sounds.pat();
        void emitTo("tree", "tree:swat");
      }, 130);
      return;
    }
    if (e === "play_end") {
      await laserWin?.hide();
      void syncTray();
      return;
    }
    if (e !== "ate" || !bowlWin) return;
    await emitTo<BowlState>("bowl", "bowl:state", { full: false });
    bowlHideTimer = window.setTimeout(() => void bowlWin.hide(), 4000);
    void settings.save();
  };

  // --- Souris ----------------------------------------------------------------------
  let grab = { dx: 0, dy: 0 };
  const input = attachInput(canvas, {
    onPet: () => cat.pet(),
    onDoubleClick: () => cat.meow(),
    onDragStart: async () => {
      const c = await getCursorPos();
      grab = { dx: c.x - cat.x, dy: c.y - cat.y };
      cat.startDrag();
    },
    onDragEnd: () => cat.release(),
    onContextMenu: async () => {
      // Identifiants préfixés « ctx- » : les événements de menu sont globaux à l'app, des ids
      // identiques à ceux du systray déclencheraient les deux actions (ex. panier activé puis désactivé).
      const menu = await Menu.new({
        items: [
          { id: "ctx-title", text: `🐾 Pixel ${cat.resting ? "est dans son panier" : cat.moodText}`, enabled: false },
          await PredefinedMenuItem.new({ item: "Separator" }),
          { id: "ctx-feed", text: "Nourrir", action: () => void feed() },
          {
            id: "ctx-play",
            text: cat.playing ? "Arrêter de jouer" : "Jouer au laser (1 min)",
            action: () => void togglePlay(),
          },
          {
            id: "ctx-nap",
            text: "Fais une sieste",
            enabled: cat.state.interruptible && !cat.sleeping,
            action: () => cat.go("lie_down"),
          },
          {
            id: "ctx-ball",
            text: world.ball ? "Ranger la pelote" : "Lancer une pelote",
            action: () => void toggleBall(),
          },
          {
            id: "ctx-basket",
            text: cat.resting ? "Sortir du panier" : "Panier — ne pas déranger (30 min)",
            action: toggleRest,
          },
          await PredefinedMenuItem.new({ item: "Separator" }),
          { id: "ctx-sound", text: "Sons", checked: saved.sound, action: () => setSound(!saved.sound) },
          { id: "ctx-hide", text: shortcut ? `Cacher (${shortcut})` : "Cacher", action: () => void hide() },
          { id: "ctx-help", text: "Aide…", action: () => void showBubble() },
        ],
      });
      await menu.popup();
    },
  });

  // --- Click-through : seuls les pixels opaques du chat captent la souris ---------
  let ignoring = false;
  const updateClickThrough = async (cursor: { x: number; y: number }) => {
    if (input.pressed) return;
    const lx = Math.floor(cursor.x - cat.x);
    const ly = Math.floor(cursor.y - cat.y);
    const inside = lx >= 0 && ly >= 0 && lx < canvas.width && ly < canvas.height;
    const onCat = inside && ctx.getImageData(lx, ly, 1, 1).data[3] > 0;
    if (onCat === ignoring) {
      ignoring = !onCat;
      await win.setIgnoreCursorEvents(ignoring);
    }
  };

  // --- Événements système ----------------------------------------------------------
  let visible = true;
  await listen("tray:feed", () => void feed());
  await listen("tray:basket", toggleRest);
  await listen("tray:play", () => void togglePlay());
  await listen("tray:ball", () => void toggleBall());
  await listen("toy:grab", async () => {
    const b = world.ball;
    if (!b) return;
    const c = await getCursorPos();
    toyGrab = { dx: c.x - b.x, dy: c.y - b.y };
    b.grab();
  });
  await listen("toy:release", () => world.ball?.release());
  await listen<string>("tray:coat", (e) => setCoat(e.payload));
  await listen<string>("tray:tree", (e) => void setTree(e.payload));
  await listen("tray:help", () => void showBubble());
  await listen("bubble:close", () => void closeBubble());
  await listen<boolean>("tray:sound", (e) => setSound(e.payload));
  await listen<number>("tray:scale", async (e) => {
    saved.scale = e.payload;
    await applyScale();
    void syncTray();
    void settings.save();
  });
  // Caché par l'utilisateur, ou masqué automatiquement par une app plein écran.
  await listen<boolean>("visibility", (e) => {
    visible = e.payload;
    if (!visible) {
      sounds.stopPurr();
      // Le papillon ne revient pas avec le chat.
      if (world.butterfly) {
        world.butterfly = null;
        nextFlyAt = performance.now() / 1000 + between(Math.random, ...FLY_EVERY);
      }
    } else {
      if (cat.food) void showBowl(true);
      if (cat.playing) void laserWin?.show();
      if (world.ball) void showToy();
      void showTree();
      if (bubbleOpen) void bubbleWin?.show();
    }
  });

  // Contexte lent : écrans, inactivité de l'utilisateur, heure, systray, sauvegarde.
  const refreshContext = async () => {
    world.areas = await getWorkAreas();
    await applyTree(); // l'écran a pu changer (résolution, barre des tâches…)
    cat.ctx.userIdle = await getIdleSeconds();
    cat.ctx.hour = new Date().getHours();
  };
  await refreshContext();
  setInterval(refreshContext, 5000);
  setInterval(syncTray, 5000);
  // Fenêtres ouvertes (plateformes) : 4 fois par seconde.
  const refreshWindows = async () => {
    if (visible) world.setWindows(await getWindowsRects());
  };
  await refreshWindows();
  setInterval(() => void refreshWindows().catch(console.error), 250);
  setInterval(() => {
    saved.x = Math.round(cat.x);
    void settings.save();
  }, 20000);

  // --- Boucle ----------------------------------------------------------------------
  let lastPos = { x: NaN, y: NaN };
  startLoop(
    async (dt) => {
      if (!visible) {
        cat.update(dt); // il continue de vivre (jauges), sans rendu ni déplacement
        return;
      }
      const cursor = await getCursorPos();
      cat.ctx.cursor = cursor;
      if (cat.state.name === "dragged") cat.dragTo(cursor.x - grab.dx, cursor.y - grab.dy);

      const ball = world.ball;
      if (ball) {
        if (ball.held) ball.holdAt(cursor.x - toyGrab.dx, cursor.y - toyGrab.dy);
        ball.step(dt, world);
        await placeToy(ball);
        // Seule la pelote elle-même capte la souris, pas les coins de sa fenêtre.
        const onBall = ball.held || Math.hypot(cursor.x - ball.x, cursor.y - ball.y) <= ball.r + 2;
        if (onBall === toyIgnoring) {
          toyIgnoring = !onBall;
          await toyWin?.setIgnoreCursorEvents(toyIgnoring);
        }
      }
      await flyStep(dt);
      cat.update(dt);
      if (bubbleOpen) await placeBubble();

      // Le point laser suit le curseur.
      if (cat.playing && laserWin) {
        const half = (LASER_SIZE * dpr) / 2;
        void laserWin.setPosition(new PhysicalPosition(Math.round(cursor.x - half), Math.round(cursor.y - half)));
      }

      if (cat.state.name === "scratch" && (scratchClock -= dt) <= 0) {
        sounds.scratch();
        scratchClock = between(Math.random, 0.25, 0.45);
      }
      if (cat.state.name === "eat" && (crunchClock -= dt) <= 0) {
        sounds.crunch();
        crunchClock = between(Math.random, 0.4, 0.8);
      }

      render();
      if (Math.round(cat.x) !== lastPos.x || Math.round(cat.y) !== lastPos.y) {
        lastPos = { x: Math.round(cat.x), y: Math.round(cat.y) };
        await moveWindow(lastPos.x, lastPos.y);
      }
      await updateClickThrough(cursor);
    },
    // La pelote en mouvement mérite une animation fluide même si le chat dort.
    () => (!visible ? 2 : cat.sleeping && !world.ball?.moving && !world.butterfly ? 10 : 30),
    (e) => debug(`erreur boucle : ${e}`),
  );

  await applyScale();
  cat.y = world.floorY(cat.x, cat.y);
  await moveWindow(cat.x, cat.y);
  render();
  void syncTray();
  // Rust affiche la fenêtre (sauf si une app est en plein écran) : pas de flash blanc.
  shortcut = await invoke<string | null>("ready");
  // Premier lancement : Pixel se présente.
  if (!saved.welcomed) window.setTimeout(() => void showBubble(), 1500);
}

boot().catch((e) => {
  console.error("boot", e);
  debug(`erreur au démarrage : ${e}`);
});
