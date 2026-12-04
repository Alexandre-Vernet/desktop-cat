// Génère une spritesheet placeholder au format d'export Aseprite (PNG + JSON « array » avec frameTags).
// Usage : npm run sprites   → assets/sprites/cat.{png,json} + assets/sprites/bowl.{png,json}
// Pour passer à de vrais sprites : exporter depuis Aseprite avec les mêmes noms de tags, et écraser ces deux fichiers.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const CELL = 32;
const PALETTE = {
  o: [59, 42, 32], // contour
  f: [232, 145, 58], // pelage roux
  l: [246, 194, 122], // ventre clair
  p: [242, 154, 160], // rose (nez, bouche)
  e: [30, 30, 30], // yeux
  k: [150, 95, 50], // croquettes
  b: [80, 130, 210], // gamelle
  d: [45, 75, 140], // gamelle ombre
  w: [190, 215, 250], // reflet
  y: [222, 84, 120], // laine
  z: [150, 46, 84], // laine sombre
  h: [250, 170, 195], // reflet laine
  a: [176, 122, 66], // osier
  c: [112, 72, 36], // osier sombre
};

// ---------- Parties du chat (orienté vers la droite) ----------
const HEAD = [".o....o.", "ofo..ofo", "offooffo", "offffffo", "offefefo", "offlplfo", ".offffo.", "..oooo.."];
const HEAD_CLOSED = HEAD.map((r) => r.replace(/e/g, "o"));
const HEAD_YAWN = [".o....o.", "ofo..ofo", "offooffo", "offffffo", "offofofo", "offpppfo", ".ofpppo.", "..oooo.."];
const HEAD_UP = [".o....o.", "ofo..ofo", "offooffo", "offefefo", "offffffo", "offlplfo", ".offffo.", "..oooo.."];
const HEAD_MEOW = [".o....o.", "ofo..ofo", "offooffo", "offffffo", "offefefo", "offlplfo", ".ofppfo.", "..oooo.."];
const HEAD_ANGRY = ["........", "oo....oo", "offooffo", "offffffo", "ofeffefo", "offlplfo", ".ofppfo.", "..oooo.."];
const HEAD_LICK = [".o....o.", "ofo..ofo", "offooffo", "offffffo", "offofofo", "offlplfo", ".offpfo.", "..oooo.."];
const HEAD_SURPRISED = [".o....o.", "ofo..ofo", "offooffo", "offffffo", "oeffffeo", "offlplfo", ".offffo.", "..oooo.."];

const BODY = [".oooooooooooo.", "offffffffffffo", "offffffffffffo", "offlllllllllfo", ".oooooooooooo."];
const LEG = ["of", "of", "oo"];
const PAW = ["oo"];
const PAW_UP = ["oo", "of", "of", "of"];
const PAW_SWIPE = ["oooo", "offf", "oooo"];
const TAIL_RUN = ["oo....", ".ofo..", "..ofoo", "...ooo"];
const TAIL_A = ["oo..", "ofo.", "ofo.", ".ofo", ".ofo", "..of"];
const TAIL_B = [".oo.", ".ofo", "ofo.", "ofo.", ".ofo", "..of"];
const TAIL_HANG = ["of", "of", "of", ".o"];

const SIT_BODY = ["...ooooo...", "..offfffo..", ".offffffo..", ".offffflo..", "offffffllo.", "offffffllo.", "offffffffo.", "ooooooooooo"];
const SIT_TAIL_A = ["oo...", "ofooo", "offff"];
const SIT_TAIL_B = ["....", "oooo", "offf"];

const LOAF = ["....oooooooo....", "..offffffffffo..", ".offffffffffffo.", "offffffffffffffo", "offlllffffffffoo", "offffffffffffffo", ".oooooooooooooo."];
const LOAF_BREATH = ["....oooooooo....", "...offffffffo...", ...LOAF.slice(1)];

const STRETCH = [
  "oo..................",
  "ofo.................",
  ".ofoooooo...........",
  ".offffffffoo........",
  "..offffffffffoo.....",
  "..offfffffllllfoo...",
  "..of.ooofffllllffo..",
  "..of....oooooooffo..",
  "..oo..........oooooo",
];

// ---------- Poses (coordonnées absolues dans la cellule 32×32, sol = ligne 31) ----------
const walk = (legs, bob, tail) => [[tail, 4, 19], ...legs.map((x) => [LEG, x, 29]), [BODY, 7, 24], [HEAD, 19, 18 + bob]];
const LEGS_A = [8, 12, 15, 19];
const LEGS_B = [9, 11, 16, 18];

const sit = (head = HEAD, tail = SIT_TAIL_A, headY = 17) => [[tail, 4, 29], [SIT_BODY, 8, 24], [head, 13, headY]];
const crouch = (head = HEAD) => [[SIT_TAIL_B, 3, 28], ...[8, 12, 15, 19].map((x) => [PAW, x, 31]), [BODY, 7, 26], [head, 19, 21]];
const lying = (head, breath = false) => (breath ? [[LOAF_BREATH, 6, 24], [head, 18, 21]] : [[LOAF, 6, 25], [head, 18, 22]]);
const stretch = () => [[STRETCH, 5, 23], [HEAD_CLOSED, 19, 23]];
const hang = (sway) => [[TAIL_HANG, 9, 26], [LEG, 12 + sway, 27], [LEG, 16 - sway, 27], [SIT_BODY, 10, 20], [HEAD_CLOSED, 12, 14]];
const fall = (spread) => [[TAIL_HANG, 9, 26], [LEG, 11 - spread, 26 + spread], [LEG, 17 + spread, 26 + spread], [SIT_BODY, 10, 20], [HEAD_SURPRISED, 12, 14]];

// ---------- Animations : tag → [pose, durée ms][] ----------
const ANIMS = {
  idle_sit: [[sit(), 500], [sit(HEAD, SIT_TAIL_B), 500], [sit(), 500], [sit(HEAD_CLOSED), 150]],
  walk: [[walk(LEGS_A, 0, TAIL_A), 110], [walk(LEGS_B, 1, TAIL_A), 110], [walk(LEGS_A, 0, TAIL_B), 110], [walk(LEGS_B, 1, TAIL_B), 110]],
  lie_down: [[crouch(), 180], [lying(HEAD), 300], [lying(HEAD_CLOSED), 300]],
  sleep: [[lying(HEAD_CLOSED), 900], [lying(HEAD_CLOSED, true), 900]],
  wake_up: [[lying(HEAD_CLOSED), 300], [lying(HEAD_YAWN), 600], [lying(HEAD_YAWN, true), 400], [stretch(), 700], [crouch(), 180], [sit(), 250]],
  petted: [[sit(HEAD_CLOSED, SIT_TAIL_A, 17), 300], [sit(HEAD_CLOSED, SIT_TAIL_B, 18), 300]],
  dragged: [[hang(0), 220], [hang(1), 220]],
  fall: [[fall(0), 100], [fall(1), 100]],
  land: [[crouch(HEAD_SURPRISED), 120], [crouch(), 140], [sit(), 150]],
};


// ---------- Phase 2 ----------
const run = (spread, tail) =>
  spread
    ? [[tail, 1, 21], [LEG, 6, 29], [LEG, 8, 28], [LEG, 20, 28], [LEG, 22, 29], [BODY, 7, 24], [HEAD, 19, 18]]
    : [[tail, 1, 20], [LEG, 10, 28], [LEG, 12, 29], [LEG, 14, 29], [LEG, 16, 28], [BODY, 7, 23], [HEAD, 19, 17]];
const eat = (head, y) => [[SIT_TAIL_B, 3, 28], ...[8, 12, 15, 19].map((x) => [PAW, x, 31]), [BODY, 7, 26], [head, 20, y]];
const groom = (head, headY, tail = SIT_TAIL_A) => [...sit(head, tail, headY), [PAW_UP, 18, 23]];

Object.assign(ANIMS, {
  groom: [[groom(HEAD, 17), 300], [groom(HEAD_LICK, 18), 250], [groom(HEAD_CLOSED, 17), 200], [groom(HEAD_LICK, 18, SIT_TAIL_B), 250], [groom(HEAD_CLOSED, 17, SIT_TAIL_B), 200], [groom(HEAD_LICK, 18), 250]],
  run: [[run(true, TAIL_RUN), 80], [run(false, TAIL_RUN), 80], [run(true, TAIL_A), 80], [run(false, TAIL_A), 80]],
  eat: [[eat(HEAD, 24), 250], [eat(HEAD_CLOSED, 25), 250], [eat(HEAD_CLOSED, 24), 250], [eat(HEAD_CLOSED, 25), 250]],
  look_up: [[sit(), 120], [sit(HEAD_UP, SIT_TAIL_A, 16), 120], [sit(HEAD_UP, SIT_TAIL_B, 16), 2000]],
  meow: [[sit(), 100], [sit(HEAD_MEOW, SIT_TAIL_A, 16), 500], [sit(), 200]],
  angry_swipe: [[sit(HEAD_ANGRY), 200], [[...sit(HEAD_ANGRY), [PAW_UP, 19, 20]], 150], [[...sit(HEAD_ANGRY), [PAW_SWIPE, 19, 22]], 250], [sit(HEAD_ANGRY), 400]],
});

// Panier en osier (mode « ne pas déranger ») : un fond derrière le chat, un bord devant.
const wicker = (w, off) => Array.from({ length: w }, (_, i) => ((i + off) % 3 === 0 ? "c" : "a")).join("");
const BASKET_BACK = ["...." + "c".repeat(18) + "....", "..cc" + "a".repeat(18) + "cc..", ".c" + wicker(22, 0) + "c.", ...[1, 2, 0, 1, 2].map((o) => "c" + wicker(24, o) + "c")];
const BASKET_FRONT = ["c".repeat(26), "c" + wicker(24, 0) + "c", "c" + wicker(24, 1) + "c", ".c" + wicker(22, 2) + "c.", ".." + "c".repeat(22) + ".."];
Object.assign(ANIMS, { basket_back: [[[[BASKET_BACK, 3, 21]], 1000]], basket_front: [[[[BASKET_FRONT, 3, 27]], 1000]] });

// Escalade : la marche tournée d'un quart de tour (tête en haut, ventre contre la fenêtre à droite).
const rotateCCW = (pose) => {
  const grid = Array.from({ length: CELL }, () => Array(CELL).fill("."));
  for (const [part, px, py] of pose)
    part.forEach((row, j) => [...row].forEach((c, k) => {
      const x = px + k, y = py + j;
      if (c !== "." && x >= 0 && y >= 0 && x < CELL && y < CELL) grid[CELL - 1 - x][y] = c;
    }));
  return [[grid.map((r) => r.join("")), 0, 0]];
};
Object.assign(ANIMS, {
  climb: [[rotateCCW(walk(LEGS_A, 0, TAIL_A)), 140], [rotateCCW(walk(LEGS_B, 1, TAIL_A)), 140], [rotateCCW(walk(LEGS_A, 0, TAIL_B)), 140], [rotateCCW(walk(LEGS_B, 1, TAIL_B)), 140]],
  jump: [[run(true, TAIL_RUN), 120], [run(true, TAIL_A), 120]],
});

// Coup de patte au ras du sol (pelote).
Object.assign(ANIMS, {
  swat: [[[...sit(), [PAW_UP, 19, 20]], 110], [[...sit(), [PAW_SWIPE, 19, 28]], 180], [sit(), 160]],
});

// Pelote de laine, 4 quarts de tour pour donner l'impression qu'elle roule.
const YARN = [
  "....zzzz....",
  "..zzyyyyzz..",
  ".zyyhyyyyyz.",
  ".zyhyyzzyyz.",
  "zyyyyzzyyyyz",
  "zyyzyyyyzyyz",
  "zyyzzyyyzzyz",
  "zyyyyyzyyyyz",
  ".zyyyzzyyyz.",
  ".zzyyyyyyzz.",
  "..zzyyyyzz..",
  "....zzzz....",
];
const rot = (p) => p[0].split("").map((_, i) => p.map((row) => row[row.length - 1 - i]).join(""));
const YARN_FRAMES = [YARN, rot(YARN), rot(rot(YARN)), rot(rot(rot(YARN)))];
const TOY_ANIMS = { roll: YARN_FRAMES.map((f) => [[[f, 0, 0]], 1000]) };

const BOWL_FULL = ["....kkkkkkkk....", "..kkkkkkkkkkkk..", ".bbbbbbbbbbbbbb.", ".bwbbbbbbbbbbbb.", "..bbbbbbbbbbbb..", "...dddddddddd..."];
const BOWL_EMPTY = ["................", "................", ".bddddddddddddb.", ".bwbbbbbbbbbbbb.", "..bbbbbbbbbbbb..", "...dddddddddd..."];
const BOWL_ANIMS = { full: [[[[BOWL_FULL, 0, 2]], 1000]], empty: [[[[BOWL_EMPTY, 0, 2]], 1000]] };

// ---------- Rendu ----------
function writeSheet(name, cw, ch, anims) {
  const frames = [];
  const frameTags = [];
  for (const [tag, list] of Object.entries(anims)) {
    const from = frames.length;
    for (const [pose, duration] of list) frames.push({ pose, duration, name: `${tag} ${frames.length - from}` });
    frameTags.push({ name: tag, from, to: frames.length - 1, direction: "forward" });
  }
  const W = cw * frames.length;
  const rgba = Buffer.alloc(W * ch * 4);
  frames.forEach((fr, i) => {
    for (const [part, px, py] of fr.pose) {
      part.forEach((row, j) =>
        [...row].forEach((c, k) => {
          const x = px + k;
          const y = py + j;
          if (c === "." || x < 0 || y < 0 || x >= cw || y >= ch) return;
          rgba.set([...PALETTE[c], 255], (y * W + i * cw + x) * 4);
        }),
      );
    }
  });
  fs.writeFileSync(path.join(outDir, `${name}.png`), png(W, ch, rgba));
  const json = {
    frames: frames.map((f, i) => ({ filename: f.name, frame: { x: i * cw, y: 0, w: cw, h: ch }, duration: f.duration })),
    meta: { app: "gen-placeholder-sprites", image: `${name}.png`, size: { w: W, h: ch }, frameTags },
  };
  fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(json, null, 1));
  console.log(`${name}.png : ${frames.length} frames, ${frameTags.length} animations`);
}

function png(w, h, data) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) data.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b) => {
    let r = 0xffffffff;
    for (const x of b) r = table[(r ^ x) & 255] ^ (r >>> 8);
    return (r ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, d) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(d.length);
    const td = Buffer.concat([Buffer.from(type), d]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(import.meta.dirname, "../assets/sprites");
fs.mkdirSync(outDir, { recursive: true });
writeSheet("cat", CELL, CELL, ANIMS);
writeSheet("bowl", 16, 8, BOWL_ANIMS);
writeSheet("toy", 12, 12, TOY_ANIMS);
