// Fenêtre du point laser : un point rouge lumineux qui pulse. Elle suit le curseur (positionnée par la fenêtre du chat).
const canvas = document.getElementById("laser") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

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
  const r = Math.min(w, h) / 2;
  const pulse = 0.85 + 0.15 * Math.sin(t / 90);
  ctx.clearRect(0, 0, w, h);
  const halo = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r * pulse);
  halo.addColorStop(0, "rgba(255, 60, 60, 1)");
  halo.addColorStop(0.18, "rgba(255, 30, 30, 0.95)");
  halo.addColorStop(0.45, "rgba(255, 0, 0, 0.35)");
  halo.addColorStop(1, "rgba(255, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
