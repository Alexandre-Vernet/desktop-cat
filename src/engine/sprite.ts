// Lecture d'une spritesheet exportée par Aseprite (JSON « array » ou « hash », avec frameTags)
// et lecture d'animations. Animator ne dépend pas du DOM → testable.

export interface Rect { x: number; y: number; w: number; h: number }

interface AsepriteFrame { frame: Rect; duration: number }
export interface AsepriteJson {
  frames: AsepriteFrame[] | Record<string, AsepriteFrame>;
  meta: { frameTags: { name: string; from: number; to: number }[] };
}

export interface AnimationDef { rects: Rect[]; durations: number[] }
export type AnimationSet = Record<string, AnimationDef>;

export function parseAseprite(json: AsepriteJson): AnimationSet {
  const frames = Array.isArray(json.frames) ? json.frames : Object.values(json.frames);
  const set: AnimationSet = {};
  for (const tag of json.meta.frameTags) {
    const slice = frames.slice(tag.from, tag.to + 1);
    set[tag.name] = { rects: slice.map((f) => f.frame), durations: slice.map((f) => f.duration) };
  }
  return set;
}

export class Animator {
  tag = "";
  index = 0;
  loop = true;
  done = false;
  private elapsed = 0;

  constructor(private readonly anims: AnimationSet) {}

  /** Lance une animation. Relancer la même animation en boucle ne la remet pas à zéro. */
  play(tag: string, loop = true) {
    if (!this.anims[tag]) throw new Error(`Animation inconnue : ${tag}`);
    if (tag === this.tag && loop && this.loop) return;
    this.tag = tag;
    this.loop = loop;
    this.index = 0;
    this.elapsed = 0;
    this.done = false;
  }

  update(dtMs: number) {
    const { durations } = this.anims[this.tag];
    this.elapsed += dtMs;
    while (!this.done && this.elapsed >= durations[this.index]) {
      this.elapsed -= durations[this.index];
      if (this.index < durations.length - 1) this.index++;
      else if (this.loop) this.index = 0;
      else this.done = true;
    }
  }

  get rect(): Rect {
    return this.anims[this.tag].rects[this.index];
  }
}

export async function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
