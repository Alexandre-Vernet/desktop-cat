# 03 — Plan technique

Stack : **Tauri v2** · **Rust** (système) · **TypeScript + Vite** (logique & rendu) · **Canvas 2D** (sprites) · cible **Windows 10/11**.

## 1. Vue d'ensemble

```
┌──────────────────────────── Process Tauri ─────────────────────────────┐
│                                                                        │
│  RUST (src-tauri/)                       WEBVIEW (src/)                │
│  ─────────────────                       ──────────────                │
│  • Création fenêtre transparente         • Boucle de jeu (rAF, 30 fps) │
│  • Systray + menu                        • Machine à états du chat     │
│  • Raccourci global                      • "Cerveau" (jauges, choix)   │
│  • Commandes système :          ◄─IPC─►  • Physique (gravité, chute)   │
│     - move_window(x, y)                  • Rendu sprites (Canvas)      │
│     - get_work_areas()                   • Gestion souris (clic, drag) │
│     - get_cursor_pos()                   • Sons (WebAudio)             │
│     - get_idle_seconds()                 • Réglages (store)            │
│     - is_fullscreen_app()                                              │
│     - get_windows_rects()  (P2)                                        │
│  • Événements → front :                                                │
│     tray:feed, tray:toggle, screen-changed, fullscreen-changed         │
└────────────────────────────────────────────────────────────────────────┘
```

**Principe** : le front (TypeScript) contient **toute** la logique du chat. Le Rust n'est qu'une couche fine « accès au système ». Ça garde le cœur du projet testable et simple.

## 2. Arborescence prévue

```
desktop-cat/
├─ docs/                       ← ce dossier
├─ assets/
│  ├─ sprites/cat.png          ← spritesheet
│  ├─ sprites/cat.json         ← découpage des frames (format Aseprite)
│  └─ sounds/*.ogg
├─ src/                        ← TypeScript
│  ├─ main.ts                  ← bootstrap, boucle principale
│  ├─ engine/
│  │  ├─ loop.ts               ← boucle à pas fixe, fps adaptatif
│  │  ├─ sprite.ts             ← lecture spritesheet + animation
│  │  ├─ physics.ts            ← gravité, vitesse, collisions sol/bords
│  │  └─ input.ts              ← clic, double-clic, drag, survol
│  ├─ cat/
│  │  ├─ Cat.ts                ← entité : position, direction, état
│  │  ├─ states/               ← un fichier par état (Idle, Walk, Sleep…)
│  │  ├─ brain.ts              ← choix du prochain comportement (utility AI)
│  │  └─ needs.ts              ← jauges énergie/faim/humeur/ennui
│  ├─ world/
│  │  ├─ screens.ts            ← zones de travail des moniteurs
│  │  └─ platforms.ts          ← « sols » : barre des tâches, (P2) fenêtres
│  ├─ system/bridge.ts         ← wrappers typés des commandes Tauri
│  └─ settings.ts              ← réglages persistés
├─ src-tauri/
│  ├─ src/main.rs              ← setup fenêtre, tray, plugins
│  ├─ src/system.rs            ← appels Win32
│  └─ tauri.conf.json
└─ package.json
```

## 3. La fenêtre

`tauri.conf.json` (extrait) :

```json
{
  "app": {
    "windows": [{
      "label": "cat",
      "width": 128, "height": 128,
      "transparent": true,
      "decorations": false,
      "alwaysOnTop": true,
      "skipTaskbar": true,
      "resizable": false,
      "shadow": false,
      "focus": false,
      "visible": false
    }]
  }
}
```

- `visible: false` puis `show()` une fois la première frame dessinée → pas de flash blanc.
- Côté Rust, au setup : `window.set_focusable(false)` et vérifier le style `WS_EX_NOACTIVATE` (sinon l'appliquer via `SetWindowLongPtrW`).
- **Click-through des coins transparents** : la zone cliquable = la boîte du chat. Option fine (P2) : lire l'alpha du pixel sous le curseur et basculer `set_ignore_cursor_events` en conséquence.
- Re-appliquer `always_on_top` périodiquement (toutes les ~5 s) : certaines apps passent au-dessus.

## 4. Déplacement de la fenêtre

La position « monde » du chat est en **pixels physiques de l'écran virtuel**. À chaque tick :

1. le front calcule la nouvelle position `(x, y)` ;
2. si elle a changé d'au moins 1 px → `invoke('move_window', {x, y})` ;
3. Rust appelle `window.set_position(PhysicalPosition)`.

Si la phase 0 révèle des saccades : déplacer la boucle de mouvement côté Rust (thread à 60 Hz qui interpole vers la cible envoyée par le front), ou basculer sur l'approche overlay (voir recommandations §2).

## 5. Machine à états du chat

```
                ┌──────────┐   timer/brain    ┌──────────┐
       ┌───────►│   IDLE   │─────────────────►│   WALK   │──┐
       │        │ (assis)  │◄─────────────────│  / RUN   │  │
       │        └────┬─────┘   arrivé/stop    └──────────┘  │
       │             │ fatigue                              │
       │        ┌────▼─────┐   ┌──────────┐                 │
       │        │ LIE_DOWN │──►│  SLEEP   │                 │
       │        └──────────┘   └────┬─────┘                 │
       │                            │ réveil (timer/souris) │
       │        ┌──────────┐   ┌────▼─────┐                 │
       ├────────│  GROOM   │   │ WAKE_UP  │ (bâille,étire)  │
       │        └──────────┘   └──────────┘                 │
       │                                                    │
  ═══ Interruptions (depuis n'importe quel état) ═══        │
       │  clic         → PETTED (ronronne)                  │
       │  mousedown+move → DRAGGED (pend) → relâché → FALL → LAND
       │  mode jeu     → CHASE (suit le curseur)            │
       │  gamelle      → GO_EAT → EAT                       │
       └────────────────────────────────────────────────────┘
```

Chaque état implémente :

```ts
interface CatState {
  name: string;
  animation: string;              // clé dans la spritesheet
  enter(cat: Cat): void;
  update(cat: Cat, dt: number): StateName | null;  // null = rester
  exit(cat: Cat): void;
  interruptible: boolean;         // ex. FALL ne l'est pas
}
```

## 6. Le « cerveau » (choix du comportement)

Approche **Utility AI** (simple et vivante) : quand l'état courant se termine, le cerveau note chaque comportement possible et tire au sort de façon pondérée.

```ts
score(SLEEP)  = (1 - energy) * 2   + nightBonus + userIdleBonus
score(WALK)   = boredom * 1.2      + energy * 0.5
score(GROOM)  = 0.3                + (mood > 0.6 ? 0.3 : 0)
score(IDLE)   = 0.5
score(ZOOMIES)= energy > 0.8 ? 0.4 : 0
→ tirage pondéré (pas toujours le max → imprévisible)
```

Jauges (0 → 1), mises à jour chaque seconde :

| Jauge | Monte quand | Baisse quand |
|---|---|---|
| `energy` | il dort | il marche/court/joue |
| `hunger` | le temps passe (lentement) | il mange |
| `mood` | caresses, jeu, repas | ignoré longtemps, faim, trop caressé |
| `boredom` | il reste immobile éveillé | il bouge, joue |

Contexte externe (via Rust) : `userIdleSeconds`, heure locale, plein écran actif.

## 7. Physique & monde

- Le chat a une position `(x, y)`, une vitesse `(vx, vy)`, et un **sol** sous lui.
- **Plateformes** : MVP = le bas de la `work_area` de chaque moniteur (= au-dessus de la barre des tâches). P2 = les bords supérieurs des fenêtres visibles (`EnumWindows` + `DwmGetWindowAttribute(DWMWA_EXTENDED_FRAME_BOUNDS)`), rafraîchis toutes les ~500 ms.
- Gravité quand il n'est pas sur un sol → état `FALL` → `LAND` à l'impact.
- Bords d'écran : demi-tour, ou passage sur l'écran voisin (P2).

## 8. Entrées souris

- La fenêtre reçoit les événements souris normalement (elle n'est pas click-through sur le chat).
- `pointerdown` + mouvement > 4 px → **drag** : on déplace la fenêtre en suivant `get_cursor_pos()` (pas les coordonnées du DOM, car la fenêtre bouge sous la souris).
- `pointerdown` + `pointerup` sans mouvement → **caresse**.
- Double-clic → miaou. Clic droit → menu contextuel natif (Tauri `Menu`).
- Mode **CHASE** : le front interroge `get_cursor_pos()` à 30 Hz et le chat court vers le curseur (le chat peut alors quitter la barre des tâches).

## 9. Commandes Rust (API système)

| Commande | Implémentation Windows |
|---|---|
| `move_window(x, y)` | `WebviewWindow::set_position` |
| `get_cursor_pos()` | `AppHandle::cursor_position()` |
| `get_work_areas()` | `available_monitors()` → `work_area()` + facteur d'échelle |
| `get_idle_seconds()` | `GetLastInputInfo` + `GetTickCount` |
| `is_fullscreen_app()` | `SHQueryUserNotificationState` (`QUNS_BUSY`, `QUNS_RUNNING_D3D_FULL_SCREEN`, `QUNS_PRESENTATION_MODE`) |
| `get_windows_rects()` (P2) | `EnumWindows` + `IsWindowVisible` + `DwmGetWindowAttribute`, filtrer les fenêtres cloaked/minimisées |

Un thread Rust vérifie `is_fullscreen_app` toutes les 2 s et émet `fullscreen-changed` → le front cache/affiche le chat.

## 10. Systray & raccourcis

Menu systray :
```
🐈 Miso
├─ Cacher / Afficher        (Ctrl+Alt+M)
├─ Nourrir
├─ Jouer (mode laser)
├─ Faire la sieste (30 min)
├─ ─────────
├─ Taille ▸ x2 / x3 / x4
├─ Sons ✓
├─ Lancer au démarrage ✓
├─ ─────────
└─ Quitter
```
Plugins : `tauri-plugin-global-shortcut`, `tauri-plugin-autostart`, `tauri-plugin-single-instance`, `tauri-plugin-store`.

## 11. Rendu & animation

- Spritesheet unique exportée depuis **Aseprite** (PNG + JSON avec tags = animations).
- `sprite.ts` lit le JSON, gère frame courante, durée par frame, boucle ou non, et le **flip horizontal** (une seule série d'images pour gauche/droite).
- Canvas à la taille du sprite × échelle, `imageSmoothingEnabled = false`.
- Effets légers dessinés en surimpression : « Zzz », cœurs, « ! », bulles.

## 12. Performance (objectifs)

| Situation | Cible |
|---|---|
| Chat actif | < 2 % CPU, ~30 fps |
| Chat endormi | < 0,5 % CPU, 8–10 fps, aucun déplacement de fenêtre |
| Chat caché | ~0 % (boucle en pause, seul le thread Rust tourne) |
| RAM | < 80 Mo |

## 13. Persistance

`tauri-plugin-store` → `%APPDATA%/<app>/settings.json` :
```json
{ "scale": 3, "sound": true, "autostart": true, "coat": "orange",
  "needs": { "energy": 0.7, "hunger": 0.2, "mood": 0.8 },
  "lastSeen": "2026-12-04T18:00:00Z", "position": { "x": 1200, "monitor": 0 } }
```
Au lancement : appliquer le temps écoulé depuis `lastSeen` aux jauges (il a faim s'il ne t'a pas vu depuis 2 jours).

## 14. Tests

- **Unitaires (Vitest)** : brain (scores, tirages avec seed fixe), needs, transitions d'états, physique. Le cœur est en TS pur, sans dépendance à Tauri → facile à tester.
- **Mode debug** (touche F12 / flag) : affiche état courant, jauges, hitbox.
- **Manuels** : DPI 100/125/150 %, 2 écrans, barre des tâches à gauche, jeu plein écran, veille/réveil du PC.

## 15. Build & distribution

- `npm run tauri build` → installeur `.msi` / `.exe` (NSIS).
- Prérequis dev : Rust (rustup), Node 20+, Visual Studio Build Tools (C++), WebView2 (déjà sur Win 11).
