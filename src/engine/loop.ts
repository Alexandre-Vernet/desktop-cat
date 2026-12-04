/**
 * Boucle à fps variable (ex. 30 fps actif, 10 fps endormi).
 * Une frame n'en chevauche jamais une autre : les appels IPC sont asynchrones.
 */
export function startLoop(
  step: (dt: number) => Promise<void> | void,
  fps: () => number,
  onError: (e: unknown) => void = console.error,
) {
  let last = performance.now();
  let busy = false;

  const tick = async (now: number) => {
    requestAnimationFrame(tick);
    if (busy || now - last < 1000 / fps() - 1) return;
    busy = true;
    const dt = Math.min((now - last) / 1000, 0.1); // évite un saut énorme après une pause
    last = now;
    try {
      await step(dt);
    } catch (e) {
      onError(e);
    } finally {
      busy = false;
    }
  };
  requestAnimationFrame(tick);
}
