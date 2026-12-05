// Bulle d'accueil (premier lancement, puis menu « Aide ») : Pixel explique comment jouer avec lui.
import { emitTo, listen } from "@tauri-apps/api/event";

export interface BubbleState {
  /** Raccourci « Cacher / Afficher » retenu, s'il y en a un. */
  shortcut: string | null;
  /** Position horizontale de la pointe (en % de la largeur), pour viser le chat. */
  tail: number;
}

const shortcut = document.getElementById("shortcut")!;
const bubble = document.getElementById("bubble")!;

await listen<BubbleState>("bubble:state", (e) => {
  const { shortcut: s, tail } = e.payload;
  shortcut.innerHTML = s ? `<b><kbd>${s.split("+").join("</kbd>+<kbd>")}</kbd></b> : je me cache (et je reviens)` : "";
  bubble.style.setProperty("--tail", `${Math.min(90, Math.max(10, tail))}%`);
});

document.getElementById("ok")!.addEventListener("click", () => void emitTo("cat", "bubble:close"));
