// Persistance (tauri-plugin-store → %APPDATA%/fr.desktopcat.app/settings.json).
import { load } from "@tauri-apps/plugin-store";
import { defaultNeeds, type Needs } from "./cat/needs";
import type { TreeSide } from "./world/tree";

export interface Saved {
  sound: boolean;
  volume: number;
  /** Taille : un pixel du sprite = scale pixels logiques (2, 3 ou 4). */
  scale: number;
  /** Pelage (voir src/coats.ts). */
  coat: string;
  needs: Needs;
  /** Position horizontale du chat à la fermeture. */
  x: number | null;
  lastSeen: string | null;
  /** Arbre à chat : coin de l'écran, ou « off ». */
  tree: TreeSide;
  /** La bulle d'accueil a déjà été lue. */
  welcomed: boolean;
}

const DEFAULTS: Saved = { sound: true, volume: 0.35, scale: 4, coat: "roux", needs: defaultNeeds(), x: null, lastSeen: null, tree: "right", welcomed: false };

export async function openSettings() {
  const store = await load("settings.json", { autoSave: false, defaults: {} });
  const data: Saved = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS) as (keyof Saved)[]) {
    const v = await store.get(key);
    if (v !== undefined && v !== null) (data as unknown as Record<string, unknown>)[key] = v;
  }
  data.needs = { ...defaultNeeds(), ...data.needs };

  return {
    data,
    async save() {
      data.lastSeen = new Date().toISOString();
      for (const [k, v] of Object.entries(data)) await store.set(k, v);
      await store.save();
    },
  };
}
