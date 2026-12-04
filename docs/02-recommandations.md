# 02 — Recommandations

## 1. Choix de la technologie

### ✅ Recommandé : **Tauri v2** (Rust côté système + TypeScript/Canvas côté affichage)

Pourquoi :
- **Tout ce dont un desktop pet a besoin est intégré** : fenêtre transparente, sans bordure, always-on-top, `skip_taskbar`, `focusable(false)`, `set_ignore_cursor_events`, icône systray, plugins officiels `autostart`, `global-shortcut`, `single-instance`, `updater`.
- **Léger** : exécutable ~5–10 Mo, RAM ~30–60 Mo (utilise WebView2, déjà présent sur Windows 11).
- **Rust** donne un accès direct et propre à l'API Win32 (crate `windows`) pour les fonctions avancées : inactivité, plein écran, détection des fenêtres.
- L'animation de sprites en Canvas 2D est triviale et très performante pour quelques dizaines d'images.

### Alternatives comparées

| Critère | **Tauri v2** | Electron | Godot 4 | C# / WPF |
|---|---|---|---|---|
| Poids de l'exe | ⭐⭐⭐ ~8 Mo | ⭐ ~150 Mo | ⭐⭐ ~70 Mo | ⭐⭐⭐ |
| RAM | ⭐⭐⭐ | ⭐ | ⭐⭐ | ⭐⭐⭐ |
| Intégration bureau (tray, taskbar, focus, autostart) | ⭐⭐⭐ natif | ⭐⭐⭐ natif | ⭐ partiel (pas de skip-taskbar natif) | ⭐⭐⭐ |
| Outils d'animation | ⭐⭐ (code) | ⭐⭐ (code) | ⭐⭐⭐ (éditeur) | ⭐ |
| Accès Win32 | ⭐⭐⭐ Rust | ⭐⭐ (ffi) | ⭐ (GDExtension) | ⭐⭐⭐ |
| Multiplateforme plus tard | ✅ | ✅ | ✅ | ❌ |
| Courbe d'apprentissage | Rust un peu raide (mais peu de Rust ici) | facile | facile | moyenne |

- **Godot 4** est un très bon second choix si tu préfères un éditeur visuel pour les animations et un esprit « jeu vidéo ». Son point faible : l'intégration Windows (masquer de la barre des tâches, no-focus) demande du bricolage.
- **Electron** marche très bien mais c'est 150 Mo pour un chat de 64 px… dommage.

> Si tu ne veux pas toucher au Rust : 90 % du code sera en TypeScript. Le Rust se limite à ~5 petites commandes système.

## 2. Choix d'architecture clé : **petite fenêtre qui se déplace**

Deux approches possibles :

| | **A. Petite fenêtre mobile** (recommandé) | B. Overlay plein écran |
|---|---|---|
| Principe | La fenêtre fait la taille du chat (~128×128) et c'est **la fenêtre** qu'on déplace | Une fenêtre transparente couvre tout l'écran, le chat est dessiné dedans |
| Clics qui traversent | Quasi gratuit (seuls les coins transparents sont concernés) | Il faut sonder la position du curseur en permanence et basculer le click-through |
| Risque de bloquer l'utilisateur | Très faible | Réel si un bug laisse le click-through désactivé |
| Fluidité | Bonne si le déplacement est piloté côté Rust | Excellente |
| Multi-écrans | Facile | Une fenêtre par écran |

👉 On part sur **A**, et la **Phase 0** de la roadmap sert justement à valider la fluidité. Si ce n'est pas assez fluide, on bascule sur B (le code du chat est indépendant de ce choix).

## 3. Recommandations de design

1. **Pixel art 32×32 ou 48×48, affiché en x3/x4** : rapide à produire, très lisible, charmant, facile à recolorer (pelages). Rendu net avec `image-rendering: pixelated`.
2. **Discret par défaut** : il vit sur la barre des tâches, en bas. Il ne monte au milieu de l'écran que si on joue avec lui. Un compagnon, pas une distraction.
3. **Le chat doit dormir beaucoup** (comme un vrai chat : 60 % du temps). C'est mignon, ça économise le CPU et ça rend ses moments actifs plus précieux.
4. **Toujours respecter l'utilisateur** : jamais de focus volé, jamais de son fort, se cacher automatiquement en plein écran.
5. **Des réactions immédiates** quand on interagit (< 100 ms) : c'est ce qui donne l'impression qu'il est vivant.
6. **Un peu d'aléatoire partout** (durées, directions, choix) : un chat prévisible devient un économiseur d'écran.

## 4. Pièges à anticiper

| Piège | Parade |
|---|---|
| **Mise à l'échelle DPI** (125 %, 150 %) qui décale les positions | Travailler en pixels physiques côté Rust, convertir proprement ; tester à 100/125/150 % |
| **Multi-écrans** avec résolutions/DPI différents | Utiliser la « zone de travail » de chaque moniteur (`work_area`), qui exclut déjà la barre des tâches |
| Barre des tâches **à gauche/en haut** ou masquée automatiquement | Se baser sur `work_area` et non sur une hauteur fixe |
| **Antivirus / SmartScreen** sur un exe non signé | Normal pour un projet perso ; signer le code plus tard si distribution |
| **Le chat vole le focus** quand on clique dessus | `focusable(false)` + vérifier `WS_EX_NOACTIVATE` |
| Consommation CPU qui grimpe | Boucle à 30 fps max, **10 fps quand il dort**, pause totale quand caché |
| Fenêtre perdue hors écran (écran débranché) | Au démarrage et à chaque changement d'écran, ramener le chat dans une zone visible |
| WebView2 qui affiche un fond blanc au démarrage | `transparent: true` + fond CSS `transparent` + afficher la fenêtre seulement une fois prête |

## 5. Ce que je recommande de NE PAS faire au début

- Pas de multi-chats, pas de LLM, pas de marche sur les fenêtres avant que le MVP soit **agréable**.
- Pas d'éditeur de réglages complexe : un menu systray suffit pour la v1.
- Ne pas viser macOS/Linux tout de suite (mais Tauri garde la porte ouverte).
