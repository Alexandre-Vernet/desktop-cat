// Fenêtre du papillon : bat des ailes (vite en vol, lentement quand il est posé).
// Sa position est fixée par la fenêtre du chat ; elle envoie ses couleurs et s'il est posé.
import { listen } from "@tauri-apps/api/event";
import { FLY_COLORS } from "./world/butterfly";

export interface FlyState { perched: boolean; colors: [string, string] }

// 9 × 7 pixels : ailes ouvertes, puis repliées. A = bord, a = aile, o = corps.
const OPEN = ["AA.o.o.AA", "AaA.o.AaA", "AaaAoAaaA", ".AaaoaaA.", ".AaAoAaA.", "..A.o.A..", "........."];
const SHUT = ["...o.o...", "....o....", "...AoA...", "..AaoaA..", "..AaoaA..", "...AoA...", "....o...."];

const canvas = document.getElementById("butterfly") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
let state: FlyState = { perched: false, colors: FLY_COLORS[0] };

const frame = (t: number) => {
  const dpr = window.devicePixelRatio;
  const w = Math.round(window.innerWidth * dpr);
  const h = Math.round(window.innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  }
  const px = w / 9;
  const period = state.perched ? 1400 : 160;
  const grid = (t % period) < period / 2 ? OPEN : SHUT;
  const colors: Record<string, string> = { A: state.colors[1], a: state.colors[0], o: "#2b2320" };
  ctx.clearRect(0, 0, w, h);
  grid.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c === ".") return;
      ctx.fillStyle = colors[c];
      ctx.fillRect(Math.round(i * px), Math.round(j * px), Math.ceil(px), Math.ceil(px));
    }),
  );
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
await listen<FlyState>("fly:state", (e) => { state = e.payload; });
