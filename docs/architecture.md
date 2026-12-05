# Architecture

Stack : **Tauri v2** · **Rust** (accès au système Windows) · **TypeScript + Vite** (logique et rendu) · **Canvas 2D** (sprites) · cible **Windows 10/11**.

## 1. Le principe

Le chat n'est **pas** une grande fenêtre transparente posée sur tout l'écran. C'est une **petite fenêtre transparente (128×128 en ×4) qui se déplace**. Les clics à côté du chat atteignent donc directement les applications en dessous, et le coût en CPU reste négligeable.

Le partage des rôles :
- **Rust** (`src-tauri/`) est une couche fine d'accès au système : fenêtres, icône de notification, raccourci global, appels Win32.
- **TypeScript** (`src/`) contient **toute la logique** du chat : comportements, physique, rendu, sons. Ce code ne dépend pas de Tauri, il est donc testable avec Vitest.

```
┌──────────────────────────── Process Tauri ─────────────────────────────┐
│  RUST (src-tauri/src)                    WEBVIEW (src/)                │
│  • 7 fenêtres transparentes              • Boucle (30 fps, 10 endormi) │
│  • Icône de notification + menu          • Machine à états du chat     │
│  • Raccourci global, démarrage auto      • Utility AI + jauges         │
│  • Visibilité (caché, plein écran)       • Monde : sols + fenêtres     │
│  • Commandes Win32 :          ◄─ IPC ─►  • Physique (chat, pelote)     │
│    move_window, get_work_areas,          • Rendu Canvas, pelages       │
│    get_cursor_pos, get_idle_seconds,     • Souris, menu contextuel     │
│    get_windows_rects                     • Sons WebAudio, réglages     │
└────────────────────────────────────────────────────────────────────────┘
```

## 2. Arborescence

```
desktop-cat/
├─ index.html, bowl.html, laser.html, toy.html,
│  tree.html, butterfly.html, bubble.html        ← une page par fenêtre
├─ assets/sprites/       ← cat / bowl / toy / tree : PNG + JSON (format Aseprite)
├─ scripts/gen-sprites.mjs                        ← dessine tous les sprites, pixel par pixel
├─ src/
│  ├─ main.ts            ← fenêtre du chat : démarrage, boucle, souris, menus, gamelle, laser, pelote
│  ├─ bowl.ts, laser.ts, toy.ts, tree.ts, butterfly.ts, bubble.ts
│  │                                            ← les fenêtres annexes (affichage seulement)
│  ├─ settings.ts        ← réglages et jauges persistés (plugin store)
│  ├─ coats.ts           ← pelages : recoloration de la spritesheet par palette
│  ├─ sound.ts           ← sons synthétisés en WebAudio (aucun fichier audio)
│  ├─ effects.ts         ← cœurs, « Zzz », etc. dessinés par-dessus le chat
│  ├─ engine/            ← loop (fps variable), sprite (lecture Aseprite), input, physics, random (seedable)
│  ├─ cat/
│  │  ├─ Cat.ts          ← l'entité : position, vitesse, état courant, réactions aux événements
│  │  ├─ brain.ts        ← Utility AI : choisit le prochain comportement
│  │  ├─ needs.ts        ← jauges et leur évolution (tous les réglages de rythme sont ici)
│  │  ├─ motion.ts       ← marche, chute, saut (helpers physiques)
│  │  └─ states/         ← un fichier par état + index.ts
│  ├─ world/
│  │  ├─ screens.ts      ← World : écrans, fenêtres, arbre, surfaces praticables
│  │  ├─ tree.ts         ← forme de l'arbre à chat (étages, poteau, pompon) et sa place à l'écran
│  │  ├─ ball.ts         ← physique de la pelote
│  │  └─ butterfly.ts    ← vol du papillon
│  └─ system/bridge.ts   ← wrappers typés des commandes Rust
├─ src-tauri/
│  ├─ src/main.rs        ← fenêtres, systray, raccourci, visibilité, plugins
│  ├─ src/system.rs      ← appels Win32
│  ├─ capabilities/default.json   ← permissions accordées au front
│  └─ tauri.conf.json    ← fenêtres, version, installeur
└─ tests/                ← tests Vitest
```

## 3. Les fenêtres

Quatre fenêtres sont déclarées dans `tauri.conf.json`, toutes transparentes, sans bordure, toujours au premier plan, hors barre des tâches et cachées au démarrage :

| Fenêtre | Rôle | Clics |
|---|---|---|
| `cat` | le chat (toute la logique tourne ici) | reçus seulement sur les pixels opaques du chat |
| `bowl` | la gamelle | traversent toujours |
| `laser` | le point rouge du mode laser | traversent toujours |
| `toy` | la pelote | reçus sur la pelote, pour l'attraper |
| `tree` | l'arbre à chat, **au niveau du bureau** (pas « toujours au premier plan ») | traversent toujours |
| `butterfly` | le papillon | traversent toujours |
| `bubble` | la bulle d'accueil | reçus (bouton « Compris ! ») |

- Au démarrage, Rust applique `WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW` : cliquer sur le chat ne vole jamais le focus clavier.
- **Click-through au pixel près** : la boucle regarde l'alpha du pixel sous le curseur et bascule `setIgnoreCursorEvents` en conséquence. Le même principe s'applique à la pelote.
- Un thread Rust réapplique « toujours au premier plan » toutes les 5 s, car certaines applications passent au-dessus.
- **L'arbre à chat vit au niveau du bureau** : `keep_on_desktop` (`system.rs`) le glisse juste devant le fond d'écran (devant la fenêtre qui contient les icônes, `SHELLDLL_DefView`), derrière toutes les autres fenêtres. C'est réappliqué toutes les 2 s. Les fenêtres des autres applications passent donc toujours devant lui : il ne gêne jamais.
- Seule la fenêtre `cat` contient de la logique. Les autres ne font que dessiner ce qu'on leur envoie (`emitTo`) et remonter les clics (pelote attrapée ou lâchée).
- **Piège connu** : une fenêtre transparente WebView2 dessinée pendant qu'elle était cachée peut réapparaître vide. On affiche donc d'abord la fenêtre, puis on lui redemande un dessin (`showToy` / `showBowl` dans `main.ts`).

## 4. Visibilité

La visibilité est centralisée côté Rust (`apply_visibility` dans `main.rs`). Le chat est visible seulement si les trois conditions suivantes sont réunies :
- il est prêt (première frame dessinée, donc pas de flash au démarrage) ;
- l'utilisateur ne l'a pas caché (systray ou raccourci) ;
- aucune application n'est en plein écran (`SHQueryUserNotificationState`, vérifié toutes les 2 s).

Quand le chat est caché, Rust cache aussi la gamelle, le laser et la pelote. Il émet aussi l'événement `visibility` ; à la réception, le front coupe le ronronnement, ou réaffiche les objets annexes.

## 5. Le monde

`World` (`src/world/screens.ts`) travaille en **pixels physiques de l'écran virtuel** :
- **Sols** : le bas de la zone de travail de chaque écran, c'est-à-dire juste au-dessus de la barre des tâches.
- **Arbre à chat** : ses trois étages sont des surfaces (`kind: "tree"`), **seulement si aucune fenêtre ne le recouvre** (`treeFree`). Le chat étant au premier plan, il aurait sinon l'air de flotter devant la fenêtre qui cache l'arbre. Si l'arbre est recouvert pendant que le chat y est, ses surfaces disparaissent et il tombe.
- **Plateformes** : le bord supérieur des fenêtres des autres applications.
  - Rust les liste dans l'ordre Z (`get_windows_rects` : `EnumWindows` + `DWMWA_EXTENDED_FRAME_BOUNDS`). Il ignore les fenêtres invisibles, minimisées, cloaked, sans titre, trop petites, ainsi que le bureau et la barre des tâches.
  - La partie d'un bord recouverte par une fenêtre au premier plan est retirée, ce qui peut découper un bord en plusieurs segments.
  - La liste est rafraîchie toutes les 250 ms. Si la surface sous le chat (ou la pelote) disparaît ou bouge, il tombe.
- Les écrans contigus forment une seule bande où le chat peut marcher. Si le sol voisin est plus bas, il y tombe.

## 6. Le chat : machine à états

Chaque état est un fichier dans `src/cat/states/` et implémente :

```ts
interface CatState {
  name: StateName;
  animation: string;        // tag dans la spritesheet
  loop: boolean;
  interruptible: boolean;   // false = une caresse ou un drag ne peut pas l'interrompre
  enter?(cat): void;
  update(cat, dt): StateName | null;   // null = rester dans l'état
  exit?(cat): void;
}
```

| Famille | États |
|---|---|
| Vie courante | `idle`, `walk`, `run`, `groom`, `look`, `meow`, `lie_down`, `sleep`, `wake_up` |
| Interactions | `petted`, `angry`, `dragged`, `fall`, `land` |
| Manger, panier | `go_eat`, `eat`, `go_basket`, `basket` |
| Explorer | `go_climb`, `climb` |
| Arbre à chat | `go_tree`, `tree_up`, `tree_down` (sauts paraboliques d'étage en étage, `aimLeap`) · `go_scratch`, `scratch` · `go_pompon`, `pompon` · `watch` |
| Jouer | `chase`, `pounce` (laser) · `chase_ball`, `swat` (pelote) · `chase_fly` (papillon) |

Quand un état se termine, `Cat.react()` vérifie d'abord ce qui est prioritaire, dans cet ordre : gamelle, laser, pelote, papillon, panier, curseur proche. En mode panier, `restTarget()` l'envoie dans le lit en haut de l'arbre (étage par étage), ou au panier s'il n'y a pas d'arbre dégagé. Sinon, il demande au **cerveau**.

## 7. Le cerveau et les jauges

**Utility AI** (`brain.ts`) : chaque comportement reçoit un score calculé à partir des jauges et du contexte. Le choix se fait ensuite par **tirage pondéré** : ce n'est pas toujours le meilleur score qui gagne, ce qui rend le chat imprévisible.

```ts
lie_down:   0.1 + (1 - energy) * 2 + nightBonus(heure) + (utilisateur absent ? 3 : 0)
walk:       boredom * 1.2 + energy * 0.5
groom:      0.3 + (mood > 0.6 ? 0.3 : 0)
idle:       0.5
run:        energy > 0.8 ? 0.4 * boredom + 0.1 : 0
meow:       hunger > 0.7 ? hunger * 0.8 : 0
chase_ball: pelote dispo et energy > 0.3 ? 0.1 + boredom * 0.6 : 0
go_climb:   fenêtre à portée et energy > 0.4 ? 0.15 + boredom * 0.5 : 0
go_tree:    arbre dégagé ? 0.15 + boredom * 0.4 + (fatigué ? (1 - energy) * 1.2 : 0) : 0
go_scratch, go_pompon : arbre dégagé ? 0.08 + boredom * 0.3 à 0.4 : 0
```

Sur l'arbre, un autre jeu de scores s'applique : se reposer, observer (`watch`, surtout en haut), monter (`tree_up`, surtout fatigué), redescendre (`tree_down`, surtout s'il s'ennuie ou a faim). En haut, se coucher reçoit un bonus : c'est là qu'il préfère dormir.

Les jauges (`needs.ts`, valeurs de 0 à 1) évoluent à chaque seconde selon l'état courant. Tous les rythmes sont réglables en haut du fichier :

| Jauge | Monte | Baisse |
|---|---|---|
| `energy` | en dormant (5 min de sieste suffisent à la recharger) | en marchant, courant, jouant, grimpant |
| `hunger` | avec le temps (de vide à plein en 3 h, deux fois moins vite en dormant) | en mangeant |
| `mood` | caresses, jeu, repas | faim, ennui, trop de caresses |
| `boredom` | en restant éveillé sans rien faire | en bougeant, en jouant |

Au lancement, `applyAbsence` applique le temps écoulé depuis la dernière session : il a dormi, et il a faim.

## 8. Physique

- `engine/physics.ts` contient la gravité et la vitesse de chute maximale. Toutes les vitesses sont exprimées en pixels logiques et multipliées par l'échelle DPI.
- `cat/motion.ts` gère la chute (`airStep`), le saut d'un bord (`hopOff`) et la marche vers une cible (`moveToward`).
- `world/butterfly.ts` gère le papillon : il volette autour du chat (à hauteur de bond), s'enfuit quand le chat bondit tout près, se pose sur la tête du chat endormi, puis repart au bout d'une minute environ. Il en passe un toutes les 8 à 20 minutes (le premier au bout de 20 s en développement).
- `world/ball.ts` gère la pelote : rebonds amortis, roulement avec frottement, traînée dans l'air, murs aux bords des écrans. Elle garde l'élan du lancer quand on la lâche.

## 9. Communication Rust ↔ front

**Commandes** (front → Rust) :
- système : `move_window`, `get_work_areas`, `get_cursor_pos`, `get_idle_seconds`, `get_windows_rects` ;
- application : `ready` (renvoie le raccourci retenu), `set_tray_state` (coches et infobulle du systray), `set_user_hidden`, `tree_to_desktop`, `debug_log` (journal `[cat] ...` affiché dans le terminal, en mode développement seulement).

**Événements** (Rust → front) :
- menu systray : `tray:feed`, `tray:play`, `tray:ball`, `tray:basket`, `tray:sound`, `tray:scale`, `tray:coat`, `tray:tree`, `tray:help` ;
- affichage : `visibility`.

> ⚠️ Les événements de menu sont **globaux** à l'application. Les identifiants du menu contextuel (clic droit, créé en JS) sont donc préfixés `ctx-`, pour ne jamais entrer en collision avec ceux du systray.

## 10. Persistance

`tauri-plugin-store` écrit dans `%APPDATA%\fr.desktopcat.app\settings.json`. On y trouve les réglages (taille, pelage, sons, volume, arbre), si la bulle d'accueil a été lue (`welcomed`), les jauges, la position horizontale et `lastSeen`. Le démarrage automatique est géré par `tauri-plugin-autostart`, et l'instance unique par `tauri-plugin-single-instance` : relancer l'application réaffiche simplement le chat.

## 11. Tests

`npm test` lance Vitest sur `tests/`. Le hasard est « seedé » (`engine/random.ts`), ce qui rend les simulations reproductibles. Les tests couvrent :
- la lecture des sprites et le cerveau ;
- les transitions d'états, le panier, la gamelle et le laser ;
- les plateformes et l'escalade, le multi-écran ;
- la physique de la pelote et le jeu du chat avec elle ;
- l'arbre à chat (étages, sauts, griffes, pompon, panier) et le papillon ;
- les pelages.

Ce qui ne se teste qu'à la main : DPI différents de 100 %, plusieurs écrans réels, barre des tâches sur le côté, jeux en plein écran, veille et réveil du PC.

## 12. Pourquoi ces choix

- **Tauri plutôt qu'Electron** : un installeur de 2 Mo au lieu de 100 Mo, et un accès direct à Win32 par Rust.
- **Une petite fenêtre qui bouge plutôt qu'un calque plein écran** : aucun risque de bloquer les clics, et un coût quasi nul.
- **Sons synthétisés** : aucun fichier audio, donc aucune licence à vérifier. On peut les remplacer plus tard par de vrais enregistrements (voir `sound.ts`).
- **Écarté volontairement** :
  - lire le clavier globalement, ce qui ressemblerait à un keylogger et inquiéterait les antivirus ;
  - copier un chat existant (jeu ou licence) : on garde notre propre chat.
