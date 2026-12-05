// Dessine les sprites de Pixel (et de ses objets) au format d'export Aseprite : PNG + JSON « array » avec frameTags.
// Usage : npm run sprites                    → assets/sprites/*.png + *.json
//         node scripts/gen-sprites.mjs --preview dossier   → en plus, des aperçus agrandis (pour vérifier le dessin)
// Pour passer à des dessins faits à la main : exporter depuis Aseprite avec les mêmes noms de tags et écraser les fichiers.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const CELL = 32;
// Les couleurs du chat (o, f, s, l, e) sont remplacées selon le pelage choisi : voir src/coats.ts (BASE).
const PALETTE = {
  o: [59, 42, 32], // contour
  f: [232, 145, 58], // pelage
  s: [196, 108, 42], // pelage ombré, rayures
  l: [250, 214, 160], // ventre, museau, pattes
  e: [30, 30, 30], // yeux
  p: [242, 154, 160], // rose (nez, oreilles, langue)
  // Gamelle
  k: [150, 95, 50], // croquettes
  K: [112, 66, 32], // croquettes sombres
  b: [80, 130, 210],
  d: [45, 75, 140],
  w: [190, 215, 250],
  // Pelote
  y: [222, 84, 120],
  z: [150, 46, 84],
  h: [250, 170, 195],
  // Panier
  a: [176, 122, 66],
  c: [112, 72, 36],
  // Arbre à chat
  O: [62, 52, 48], // contour du bois
  m: [205, 196, 182], // moquette
  M: [168, 158, 144], // moquette ombrée
  j: [222, 196, 142], // sisal
  J: [182, 152, 100], // sisal sombre
  u: [96, 160, 170], // coussin
  U: [64, 118, 128], // coussin ombré
};

// ---------- Parties du chat (tourné vers la droite) ----------
const HEAD = [
  ".o...o...",
  "oso.opo..",
  "ossoofffo",
  "offfffffo",
  "offfefefo",
  "osfffllpo",
  ".osffllo.",
  "..oooooo.",
];
const HEAD_CLOSED = HEAD.map((r) => r.replace(/e/g, "o"));
const HEAD_UP = [HEAD[0], HEAD[1], HEAD[2], "offfefefo", "offfffffo", HEAD[5], HEAD[6], HEAD[7]];
const HEAD_MEOW = [...HEAD.slice(0, 5), "osfffllpo", ".osfflpp.", "..oooooo."];
const HEAD_YAWN = [...HEAD_CLOSED.slice(0, 5), "osffflppo", ".osflppo.", "..oooooo."];
const HEAD_ANGRY = [".........", "oo...oo..", "ossoooffo", "offofoffo", "offfefefo", "osfffllpo", ".osfpppo.", "..oooooo."];
const HEAD_LICK = [...HEAD_CLOSED.slice(0, 6), ".osffllop", "..ooooo.."];
const HEAD_SURPRISED = [HEAD[0], HEAD[1], HEAD[2], "offfefefo", "offfefefo", HEAD[5], HEAD[6], HEAD[7]];

const BODY = [
  ".oooooooooooooo.",
  "osfssfssfffffffo",
  "ossfffffffffffffo".slice(0, 16),
  "osffffffffffffl" + "o",
  "osflllllllllllo" + ".",
  ".ooooooooooooo..",
];
const LEG = ["of", "of", "ol", "oo"];
const LEG_B = ["os", "os", "ol", "oo"];
const LEG_UP = ["of", "ol", "oo"];
const PAW = ["oo"];
const PAW_UP = ["oo", "ol", "of", "of"];
const PAW_SWIPE = ["oooo", "olll", "oooo"];
const TAIL_RUN = ["oo....", ".oso..", "..ofoo", "...ooo"];
const TAIL_RUN2 = [".o....", "oso...", "..ofoo", "...ooo"];
const TAIL_A = ["oo..", "oso.", "ofo.", ".oso", ".ofo", "..os"];
const TAIL_B = [".oo.", ".oso", "ofo.", "oso.", ".ofo", "..os"];
const TAIL_C = ["....", ".oo.", "oso.", "ofo.", ".oso", "..os"];
const TAIL_HANG = ["os", "of", "os", ".o"];

const SIT_BODY = [
  "...ooooo...",
  "..ossffo...",
  ".ossfffflo.",
  ".osfffffl o".replace(" ", "l"),
  "ossffffollo",
  "osfffffollo",
  "osffffoollo",
  "ooooooooooo",
];
const SIT_TAIL_A = ["oo...", "osooo", "ossff"];
const SIT_TAIL_B = [".....", "ooooo", "ossff"];

const LOAF = [
  "....oooooooo....",
  "..ossfssfsfffo..",
  ".osffffffffffffo",
  "osffffffffffffffo".slice(0, 16),
  "oooooooofffffffo",
  "osfsfsfsoolllloo",
  ".oooooooooooooo.",
];
const LOAF_BREATH = ["....oooooooo....", "...osfssfsffo...", ...LOAF.slice(1)];

const STRETCH = [
  "oo..................",
  "oso.................",
  ".osoooooo...........",
  ".osfssffffoo........",
  "..ossffffffffoo.....",
  "..osfffffllllfoo....",
  "..of.ooofffllllffo..",
  "..of....oooooooffo..",
  "..oo..........oooooo",
];

// Debout contre le poteau (griffes) : corps vertical, pattes avant tendues vers la droite.
const UPRIGHT = [
  ".ooooo.",
  "osfffo.",
  "ossfflo",
  "osfffllo".slice(0, 7),
  "ossffllo".slice(0, 7),
  "osfffllo".slice(0, 7),
  "ossffllo".slice(0, 7),
  "osfffflo".slice(0, 7),
  "osffffo.",
  ".oooooo",
].map((r) => r.padEnd(7, ".").slice(0, 7));
const ARM = ["ooooooo", "ollllll", "ooooooo"];
const ARM_LOW = ["oooooo.", "olllllo", "ooooooo"];

// ---------- Poses (coordonnées dans la cellule 32×32, sol = ligne 31) ----------
const walk = (legs, bob, tail) => [
  [tail, 3, 18],
  [LEG_B, legs[0], 28],
  [LEG_B, legs[1], 28],
  [LEG, legs[2], 28],
  [LEG, legs[3], 28],
  [BODY, 6, 23],
  [HEAD, 19, 17 + bob],
];
const WALK_LEGS = [
  [8, 11, 16, 19],
  [9, 11, 16, 18],
  [10, 10, 17, 17],
  [11, 8, 18, 16],
  [10, 9, 17, 17],
  [9, 10, 16, 18],
];

const sit = (head = HEAD, tail = SIT_TAIL_A, headY = 17) => [[tail, 3, 29], [SIT_BODY, 8, 24], [head, 12, headY]];
const crouch = (head = HEAD) => [[SIT_TAIL_B, 2, 28], ...[8, 12, 16, 19].map((x) => [PAW, x, 31]), [BODY, 6, 26], [head, 19, 21]];
const lying = (head, breath = false) => (breath ? [[LOAF_BREATH, 5, 24], [head, 17, 21]] : [[LOAF, 5, 25], [head, 17, 22]]);
const stretch = () => [[STRETCH, 4, 23], [HEAD_CLOSED, 18, 23]];
const hang = (sway) => [[TAIL_HANG, 9, 26], [LEG_UP, 12 + sway, 28], [LEG_UP, 16 - sway, 28], [SIT_BODY, 10, 21], [HEAD_CLOSED, 11, 14]];
const fall = (spread) => [[TAIL_HANG, 9, 26], [LEG_UP, 11 - spread, 27 + spread], [LEG_UP, 17 + spread, 27 + spread], [SIT_BODY, 10, 20], [HEAD_SURPRISED, 11, 13]];

const ANIMS = {
  idle_sit: [
    [sit(), 700], [sit(HEAD, SIT_TAIL_B), 500], [sit(), 600], [sit(HEAD_CLOSED), 140], [sit(), 500], [sit(HEAD, SIT_TAIL_B), 500],
  ],
  walk: WALK_LEGS.map((legs, i) => [walk(legs, i % 3 === 1 ? 1 : 0, i < 3 ? TAIL_A : TAIL_B), 100]),
  lie_down: [[crouch(), 180], [lying(HEAD), 300], [lying(HEAD_CLOSED), 300]],
  sleep: [[lying(HEAD_CLOSED), 900], [lying(HEAD_CLOSED, true), 900], [lying(HEAD_CLOSED), 900], [lying(HEAD_CLOSED, true), 1100]],
  wake_up: [[lying(HEAD_CLOSED), 300], [lying(HEAD_YAWN), 600], [lying(HEAD_YAWN, true), 400], [stretch(), 700], [crouch(), 180], [sit(), 250]],
  petted: [[sit(HEAD_CLOSED, SIT_TAIL_A, 17), 300], [sit(HEAD_CLOSED, SIT_TAIL_B, 18), 300]],
  dragged: [[hang(0), 220], [hang(1), 220]],
  fall: [[fall(0), 100], [fall(1), 100]],
  land: [[crouch(HEAD_SURPRISED), 120], [crouch(), 140], [sit(), 150]],
};

const run = (spread, tail) =>
  spread
    ? [[tail, 0, 21], [LEG_B, 5, 28], [LEG_B, 8, 27], [LEG, 20, 27], [LEG, 23, 28], [BODY, 6, 23], [HEAD, 19, 17]]
    : [[tail, 0, 20], [LEG_B, 10, 27], [LEG_B, 12, 28], [LEG, 14, 28], [LEG, 16, 27], [BODY, 6, 22], [HEAD, 19, 16]];
const eat = (head, y) => [[SIT_TAIL_B, 2, 28], ...[8, 12, 16, 19].map((x) => [PAW, x, 31]), [BODY, 6, 26], [head, 20, y]];
const groom = (head, headY, tail = SIT_TAIL_A) => [...sit(head, tail, headY), [PAW_UP, 18, 23]];

Object.assign(ANIMS, {
  groom: [[groom(HEAD, 17), 300], [groom(HEAD_LICK, 18), 250], [groom(HEAD_CLOSED, 17), 200], [groom(HEAD_LICK, 18, SIT_TAIL_B), 250], [groom(HEAD_CLOSED, 17, SIT_TAIL_B), 200], [groom(HEAD_LICK, 18), 250]],
  run: [[run(true, TAIL_RUN), 80], [run(false, TAIL_RUN), 80], [run(true, TAIL_RUN2), 80], [run(false, TAIL_RUN2), 80]],
  eat: [[eat(HEAD, 24), 250], [eat(HEAD_CLOSED, 25), 250], [eat(HEAD_CLOSED, 24), 250], [eat(HEAD_CLOSED, 25), 250]],
  look_up: [[sit(), 120], [sit(HEAD_UP, SIT_TAIL_A, 16), 120], [sit(HEAD_UP, SIT_TAIL_B, 16), 2000]],
  meow: [[sit(), 100], [sit(HEAD_MEOW, SIT_TAIL_A, 16), 500], [sit(), 200]],
  angry_swipe: [[sit(HEAD_ANGRY), 200], [[...sit(HEAD_ANGRY), [PAW_UP, 19, 20]], 150], [[...sit(HEAD_ANGRY), [PAW_SWIPE, 19, 22]], 250], [sit(HEAD_ANGRY), 400]],
  // Observe (depuis l'arbre) : assis, la queue qui bat doucement, clignements.
  watch: [[sit(HEAD, SIT_TAIL_A), 900], [sit(HEAD, SIT_TAIL_B), 700], [sit(HEAD_CLOSED, SIT_TAIL_B), 120], [sit(HEAD, SIT_TAIL_A), 900]],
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
  climb: [0, 1, 3, 4].map((i) => [rotateCCW(walk(WALK_LEGS[i], 0, i < 2 ? TAIL_A : TAIL_B)), 140]),
  jump: [[run(true, TAIL_RUN), 120], [run(true, TAIL_RUN2), 120]],
});

// Coup de patte au ras du sol (pelote, pompon).
Object.assign(ANIMS, {
  swat: [[[...sit(), [PAW_UP, 19, 20]], 110], [[...sit(), [PAW_SWIPE, 19, 28]], 180], [sit(), 160]],
});

// Se fait les griffes : debout, les pattes avant contre le poteau (à droite), qui griffent de haut en bas.
// La pointe des pattes est en colonne SCRATCH_TIP (src/cat/states/tree.ts doit avoir la même valeur).
const SCRATCH_TIP = 25;
const scratch = (armY, head = HEAD_CLOSED, tail = TAIL_A) => [
  [tail, 8, 21],
  [LEG_B, 13, 28],
  [LEG, 17, 28],
  [UPRIGHT, 12, 19],
  [head, 13, 11],
  [armY < 18 ? ARM : ARM_LOW, SCRATCH_TIP - 6, armY],
];
Object.assign(ANIMS, {
  scratch: [[scratch(17), 140], [scratch(19), 140], [scratch(21), 140], [scratch(17, HEAD_CLOSED, TAIL_B), 140], [scratch(19, HEAD_CLOSED, TAIL_B), 140], [scratch(21, HEAD, TAIL_B), 140]],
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

const BOWL_FULL = ["...kKkkKkkKk....", "..kkKkkkKkkKkk..", ".bbbbbbbbbbbbbb.", ".bwbbbbbbbbbbbb.", "..bbbbbbbbbbbb..", "...dddddddddd..."];
const BOWL_EMPTY = ["................", "................", ".bddddddddddddb.", ".bwbbbbbbbbbbbb.", "..bbbbbbbbbbbb..", "...dddddddddd..."];
const BOWL_ANIMS = { full: [[[[BOWL_FULL, 0, 2]], 1000]], empty: [[[[BOWL_EMPTY, 0, 2]], 1000]] };

// ---------- Arbre à chat (56 × 84, posé au sol) ----------
// Les positions des plateformes doivent correspondre à src/world/tree.ts.
const TREE_W = 56;
const TREE_H = 84;
function drawTree() {
  const g = Array.from({ length: TREE_H }, () => Array(TREE_W).fill("."));
  const rect = (x1, y1, x2, y2, c) => {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = c;
  };
  // Une plateforme : dessus en moquette, tranche ombrée, contour.
  const platform = (x1, x2, top) => {
    rect(x1, top, x2, top + 4, "O");
    rect(x1 + 1, top + 1, x2 - 1, top + 2, "m");
    rect(x1 + 1, top + 3, x2 - 1, top + 3, "M");
  };
  // Poteau en sisal (rayures horizontales).
  const post = (x1, x2, y1, y2) => {
    rect(x1, y1, x2, y2, "O");
    for (let y = y1; y <= y2; y++) rect(x1 + 1, y, x2 - 1, y, y % 3 === 0 ? "J" : "j");
  };
  post(25, 30, 18, 80);
  post(44, 48, 44, 80); // petit poteau sous la plateforme du milieu
  // Socle.
  rect(6, 79, 49, 83, "O");
  rect(7, 80, 48, 81, "m");
  rect(7, 82, 48, 82, "M");
  platform(2, 25, 60); // bas, à gauche
  platform(30, 53, 40); // milieu, à droite
  platform(3, 29, 18); // haut : le lit
  // Coussin et rebords du lit, sur la plateforme du haut.
  rect(3, 13, 5, 18, "O");
  rect(4, 14, 4, 17, "M");
  rect(27, 13, 29, 18, "O");
  rect(28, 14, 28, 17, "M");
  rect(6, 15, 26, 17, "O");
  rect(6, 16, 26, 16, "u");
  rect(6, 17, 26, 17, "U");
  // Accroche du pompon sous la plateforme du bas.
  rect(3, 65, 5, 65, "O");
  return g.map((r) => r.join(""));
}
const TREE_ANIMS = { tree: [[[[drawTree(), 0, 0]], 1000]] };

// ---------- Rendu ----------
function render(cw, ch, anims) {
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
          if (!PALETTE[c]) throw new Error(`Couleur inconnue « ${c} » (${fr.name})`);
          rgba.set([...PALETTE[c], 255], (y * W + i * cw + x) * 4);
        }),
      );
    }
  });
  return { frames, frameTags, W, rgba };
}

function writeSheet(name, cw, ch, anims) {
  const { frames, frameTags, W, rgba } = render(cw, ch, anims);
  fs.writeFileSync(path.join(outDir, `${name}.png`), png(W, ch, rgba));
  const json = {
    frames: frames.map((f, i) => ({ filename: f.name, frame: { x: i * cw, y: 0, w: cw, h: ch }, duration: f.duration })),
    meta: { app: "gen-sprites", image: `${name}.png`, size: { w: W, h: ch }, frameTags },
  };
  fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(json, null, 1));
  console.log(`${name}.png : ${frames.length} frames, ${frameTags.length} animations`);
  if (previewDir) preview(name, cw, ch, frames, frameTags, W, rgba);
}

/** Aperçu agrandi : une ligne par animation, sur un fond clair quadrillé. */
function preview(name, cw, ch, frames, frameTags, W, rgba) {
  const S = Number(process.env.PREVIEW_SCALE) || (cw > 40 ? 4 : 6);
  const only = process.env.PREVIEW_TAGS?.split(",");
  if (only) frameTags = frameTags.filter((t) => only.includes(t.name));
  if (!frameTags.length) return;
  const pad = 2;
  const cols = Math.max(...frameTags.map((t) => t.to - t.from + 1));
  const PW = cols * (cw + pad) * S;
  const PH = frameTags.length * (ch + pad) * S;
  const out = Buffer.alloc(PW * PH * 4);
  for (let y = 0; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const v = (Math.floor(x / (S * 4)) + Math.floor(y / (S * 4))) % 2 ? 236 : 222;
      out.set([v, v, v, 255], (y * PW + x) * 4);
    }
  frameTags.forEach((t, row) => {
    for (let f = t.from; f <= t.to; f++) {
      const col = f - t.from;
      for (let y = 0; y < ch; y++)
        for (let x = 0; x < cw; x++) {
          const si = (y * W + f * cw + x) * 4;
          if (rgba[si + 3] === 0) continue;
          for (let dy = 0; dy < S; dy++)
            for (let dx = 0; dx < S; dx++) {
              const X = (col * (cw + pad) + x) * S + dx;
              const Y = (row * (ch + pad) + y) * S + dy;
              rgba.copy(out, (Y * PW + X) * 4, si, si + 4);
            }
        }
    }
  });
  fs.writeFileSync(path.join(previewDir, `${name}-preview.png`), png(PW, PH, out));
  console.log("  lignes :", frameTags.map((t) => t.name).join(", "));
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
const pi = process.argv.indexOf("--preview");
const previewDir = pi > 0 ? path.resolve(process.argv[pi + 1]) : null;
fs.mkdirSync(outDir, { recursive: true });
if (previewDir) fs.mkdirSync(previewDir, { recursive: true });
writeSheet("cat", CELL, CELL, ANIMS);
writeSheet("bowl", 16, 8, BOWL_ANIMS);
writeSheet("toy", 12, 12, TOY_ANIMS);
writeSheet("tree", TREE_W, TREE_H, TREE_ANIMS);
