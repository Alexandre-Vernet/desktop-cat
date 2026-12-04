# 05 — Assets & animations

## Le vrai chantier du projet

Le code d'un desktop pet est raisonnable. Ce qui fait qu'on **l'aime**, ce sont les animations. Il faut donc s'en occuper tôt.

## Format recommandé

- **Pixel art**, sprite de **32×32** (ou 48×48 pour plus de détails), affiché en ×3 / ×4.
- Palette limitée (8–16 couleurs) → recoloration facile pour d'autres pelages.
- Un seul sens dessiné (vers la droite), l'autre obtenu par **flip horizontal**.
- Outil : **Aseprite** (~20 €, la référence) ou **LibreSprite / Pixelorama** (gratuits). Export : 1 PNG + 1 JSON avec un **tag par animation**.

## Liste des animations

| Tag | Frames (approx.) | Boucle | Phase | Notes |
|---|---|---|---|---|
| `idle_sit` | 4 | ✅ | 1 | assis, queue qui bouge, clignement |
| `walk` | 6–8 | ✅ | 1 | |
| `lie_down` | 4 | ❌ | 1 | transition assis → couché |
| `sleep` | 4 | ✅ | 1 | enroulé, respiration lente (+ « Zzz » en overlay) |
| `wake_up` | 6 | ❌ | 1 | bâillement + étirement |
| `petted` | 4 | ✅ | 1 | yeux fermés, content |
| `dragged` | 2–4 | ✅ | 1 | pend, pattes ballantes |
| `fall` | 2 | ✅ | 1 | |
| `land` | 3 | ❌ | 1 | |
| `groom` | 6–8 | ✅ | 2 | se lèche la patte |
| `run` | 6 | ✅ | 2 | zoomies / poursuite |
| `eat` | 4 | ✅ | 2 | tête dans la gamelle |
| `look_up` / `look_around` | 3 | ❌ | 2 | réagit au curseur |
| `angry_swipe` | 4 | ❌ | 2 | trop caressé |
| `meow` | 3 | ❌ | 2 | bouche ouverte |
| `jump` / `climb` | 4–6 | ❌ | 4 | pour monter sur les fenêtres |

**Total MVP : ~35–40 frames.** Total complet : ~80 frames.

Objets séparés : gamelle, panier, pelote, cœur, « Zzz », « ! », « ? ».

## Où trouver / comment produire les sprites

1. **Placeholder immédiat** : formes simples ou sprite très basique dessiné en 1 h → permet de coder sans attendre.
2. **Packs gratuits/payants** (itch.io, OpenGameArt) : chercher « cat sprite pixel art » — **vérifier la licence** (CC0 idéal ; CC-BY = créditer ; certaines interdisent la redistribution).
3. **Dessin maison** dans Aseprite : 32×32 est très accessible même en débutant.
4. **Commande à un pixel artist** (Fiverr, itch.io, Reddit r/PixelArt « for hire ») : pour un résultat vraiment soigné, compter quelques dizaines à quelques centaines d'euros selon le nombre de frames.

> Ma reco : **placeholder pour les phases 0–1**, puis décider entre pack et commande une fois qu'on a vu le chat bouger.

## Sons (P2)

`purr.ogg` (boucle douce), `meow_1..3.ogg` (variantes), `eat.ogg`, `hiss.ogg`. Sources : freesound.org (vérifier licences, CC0 de préférence). Volume bas par défaut.
