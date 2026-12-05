// Pelages : recoloration de la spritesheet en remplaçant les couleurs de la palette de base.
// Une vraie spritesheet doit utiliser exactement ces couleurs pour le contour, le pelage, le ventre et les yeux.

export type RGB = [number, number, number];

/** Palette de base (pelage roux), telle que dessinée dans la spritesheet. */
export const BASE = {
  outline: [59, 42, 32] as RGB,
  fur: [232, 145, 58] as RGB,
  shade: [196, 108, 42] as RGB,
  belly: [250, 214, 160] as RGB,
  eyes: [30, 30, 30] as RGB,
};

export type Palette = typeof BASE;

export const COATS: Record<string, Palette> = {
  roux: BASE,
  noir: { outline: [14, 14, 18], fur: [48, 48, 56], shade: [32, 32, 38], belly: [78, 78, 90], eyes: [214, 200, 70] },
  gris: { outline: [44, 46, 54], fur: [138, 142, 154], shade: [108, 112, 124], belly: [196, 200, 210], eyes: [30, 30, 30] },
  blanc: { outline: [110, 104, 104], fur: [240, 237, 232], shade: [214, 208, 200], belly: [255, 252, 248], eyes: [70, 130, 200] },
  creme: { outline: [96, 72, 52], fur: [234, 204, 160], shade: [208, 170, 122], belly: [250, 236, 212], eyes: [30, 30, 30] },
  chocolat: { outline: [38, 22, 14], fur: [118, 72, 44], shade: [88, 50, 28], belly: [168, 120, 84], eyes: [220, 170, 60] },
};

export const DEFAULT_COAT = "roux";

/** Remplace, pixel par pixel, chaque couleur de `from` par la couleur correspondante de `to`. */
export function recolor(data: Uint8ClampedArray, from: Palette, to: Palette) {
  const keys = Object.keys(from) as (keyof Palette)[];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    for (const k of keys) {
      const [r, g, b] = from[k];
      if (data[i] === r && data[i + 1] === g && data[i + 2] === b) {
        data.set(to[k], i);
        break;
      }
    }
  }
}

/** Version recolorée d'une image, utilisable comme source de drawImage. */
export function coatedSheet(img: HTMLImageElement, coat: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const palette = COATS[coat] ?? BASE;
  if (palette !== BASE) {
    const d = ctx.getImageData(0, 0, c.width, c.height);
    recolor(d.data, BASE, palette);
    ctx.putImageData(d, 0, 0);
  }
  return c;
}
