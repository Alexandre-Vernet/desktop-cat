// Bootstrap : relie le chat (logique pure) au système (Tauri), au rendu (Canvas) et aux sons.
import { invoke } from "@tauri-apps/api/core";
import { emitTo, listen } from "@tauri-apps/api/event";
import { Menu, PredefinedMenuItem } from "@tauri-apps/api/menu";
import { PhysicalPosition, PhysicalSize, Window, getCurrentWindow } from "@tauri-apps/api/window";
import sheetUrl from "../assets/sprites/cat.png";
import sheetJson from "../assets/sprites/cat.json";
import type { BowlState } from "./bowl";
import { Cat } from "./cat/Cat";
import { applyAbsence } from "./cat/needs";
import { drawEffects } from "./effects";
import { attachInput } from "./engine/input";
import { startLoop } from "./engine/loop";
import { between } from "./engine/random";
import { loadImage, parseAseprite, type AsepriteJson, type Rect } from "./engine/sprite";
import { openSettings } from "./settings";
import { Sounds } from "./sound";
import { getCursorPos, getIdleSeconds, getWorkAreas, moveWindow } from "./system/bridge";
import { World } from "./world/screens";

const CELL = 32; // taille d'une frame du chat, en pixels du sprite
const BOWL_W = 16; // taille de la gamelle, en pixels du sprite
const BOWL_H = 8;
const REST_SECONDS = 30 * 60;
const SCALES = [2, 3, 4];

/** Journal de debug, en mode dev uniquement. */
const debug = (line: string) => {
  if (import.meta.env.DEV) void invoke("debug_log", { line }).catch(() => {});
};

const win = getCurrentWindow();
const canvas = document.getElementById("cat") as HTMLCanvasElement;
const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

// Un pixel du sprite = PX pixels physiques = taille choisie × échelle DPI de l'écran.
let dpr = window.devicePixelRatio;
let PX = Math.round(4 * dpr);

async function boot() {
  const [img, areas, size, settings, bowlWin] = await Promise.all([
    loadImage(sheetUrl),
    getWorkAreas(),
    win.outerSize(),
    openSettings(),
    Window.getByLabel("bowl"),
  ]);
  const saved = settings.data;
  if (!SCALES.includes(saved.scale)) saved.scale = 4;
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
    const layer = (r: Rect) => ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, CELL * PX, CELL * PX);
    ctx.save();
    if (cat.dir === -1) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    const inBasket = cat.state.name === "basket";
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
    world.winW = world.winH = CELL * PX;
    world.px = PX;
    cat.unit = dpr;
    await bowlWin?.setSize(new PhysicalSize(BOWL_W * PX, BOWL_H * PX));
    render();
  };
  // Le chat passe sur un écran avec une autre mise à l'échelle (125 %, 150 %…).
  await win.onScaleChanged(() => void applyScale());

  // --- Sons ------------------------------------------------------------------------
  const sounds = new Sounds();
  sounds.setEnabled(saved.sound);
  sounds.volume = saved.volume;
  cat.onStateChange = (from, to) => {
    debug(`${from} → ${to}  x=${Math.round(cat.x)} basket=${JSON.stringify(cat.basket)}`);
    if (to === "petted") sounds.startPurr();
    else if (from === "petted") sounds.stopPurr();
    if (to === "meow") sounds.meow();
    if (to === "angry") sounds.hiss();
  };
  let crunchClock = 0;

  // --- Systray ---------------------------------------------------------------------
  const syncTray = () => {
    const pct = (v: number) => `${Math.round(v * 100)} %`;
    const n = cat.needs;
    const tooltip =
      `Desktop Cat${cat.resting ? " — dans son panier" : ""}\n` +
      `Énergie ${pct(n.energy)} · Faim ${pct(n.hunger)}\n` +
      `Humeur ${pct(n.mood)} · Ennui ${pct(n.boredom)}`;
    return invoke("set_tray_state", {
      sound: saved.sound,
      scale: saved.scale,
      resting: cat.resting,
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
    await emitTo<BowlState>("bowl", "bowl:state", { full: true });
    await bowlWin.show();
    cat.feed(center);
    void syncTray();
  };

  cat.onEvent = async (e) => {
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
          { id: "ctx-feed", text: "Nourrir", action: () => void feed() },
          {
            id: "ctx-nap",
            text: "Fais une sieste",
            enabled: cat.state.interruptible && !cat.sleeping,
            action: () => cat.go("lie_down"),
          },
          {
            id: "ctx-basket",
            text: cat.resting ? "Sortir du panier" : "Panier — ne pas déranger (30 min)",
            action: toggleRest,
          },
          await PredefinedMenuItem.new({ item: "Separator" }),
          { id: "ctx-sound", text: "Sons", checked: saved.sound, action: () => setSound(!saved.sound) },
          { id: "ctx-hide", text: shortcut ? `Cacher (${shortcut})` : "Cacher", action: () => void hide() },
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
    if (!visible) sounds.stopPurr();
    else if (cat.food) void bowlWin?.show();
  });

  // Contexte lent : écrans, inactivité de l'utilisateur, heure, systray, sauvegarde.
  const refreshContext = async () => {
    world.areas = await getWorkAreas();
    cat.ctx.userIdle = await getIdleSeconds();
    cat.ctx.hour = new Date().getHours();
  };
  await refreshContext();
  setInterval(refreshContext, 5000);
  setInterval(syncTray, 5000);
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
      cat.update(dt);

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
    () => (!visible ? 2 : cat.sleeping ? 10 : 30),
    (e) => debug(`erreur boucle : ${e}`),
  );

  await applyScale();
  cat.y = world.floorY(cat.x, cat.y);
  await moveWindow(cat.x, cat.y);
  render();
  void syncTray();
  // Rust affiche la fenêtre (sauf si une app est en plein écran) : pas de flash blanc.
  shortcut = await invoke<string | null>("ready");
}

boot().catch((e) => console.error("boot", e));
