# Sprites et sons

## Les sprites actuels

Pixel et ses objets sont **dessinés par code**, pixel par pixel, dans `scripts/gen-sprites.mjs` : chaque partie (tête, corps, pattes, queue…) est une petite grille de caractères, chaque caractère une couleur de la palette, et les poses assemblent ces parties. `npm run sprites` régénère les fichiers ; `node scripts/gen-sprites.mjs --preview dossier` écrit en plus des aperçus agrandis (une ligne par animation) pour vérifier le résultat. Les spritesheets produites dans `assets/sprites/` :

| Fichier | Contenu |
|---|---|
| `cat.png` + `cat.json` | Pixel : 79 frames de 32×32, 22 animations |
| `bowl.png` + `bowl.json` | la gamelle : `full` et `empty` |
| `toy.png` + `toy.json` | la pelote : 4 quarts de tour (`roll`) |
| `tree.png` + `tree.json` | l'arbre à chat (56×84), sans le pompon : il est dessiné par `src/tree.ts` pour pouvoir se balancer |

Le papillon (9×7, deux battements d'ailes, plusieurs couleurs) est dessiné directement par `src/butterfly.ts`.

> Les plateformes de l'arbre et la position du poteau et du pompon sont aussi décrites dans `src/world/tree.ts` : si tu modifies le dessin de l'arbre, mets ces deux endroits à jour ensemble.

Le chat n'est dessiné que tourné vers la droite. L'autre sens s'obtient par miroir horizontal.

## Format attendu (pour remplacer les dessins)

- Pixel art, frames de **32×32**, affichées en ×2, ×3 ou ×4 (`imageSmoothingEnabled = false`).
- Export **Aseprite** : un PNG et un JSON au format **« Array »**, avec un **tag par animation** (le nom du tag doit correspondre exactement). La durée de chaque frame est lue dans le JSON.
- Outils : **Aseprite** (la référence, ~20 €), ou **LibreSprite** et **Pixelorama** (gratuits).
- Pour recolorer les pelages, le code remplace des couleurs précises : contour, pelage, ombre (rayures), ventre, yeux. Garde donc les couleurs de base de la palette (`BASE` dans `src/coats.ts`), ou adapte `BASE` à ton dessin.

## Les animations du chat

| Tag | Frames actuelles | Utilisé par |
|---|---|---|
| `idle_sit` | 6 | assis, queue qui bouge |
| `walk` | 6 | marche |
| `run` | 4 | zoomies, poursuites (laser, pelote) |
| `lie_down` | 3 | assis → couché |
| `sleep` | 4 | dort (« Zzz » ajouté par `effects.ts`) |
| `wake_up` | 6 | bâille, s'étire |
| `petted` | 2 | caressé, yeux fermés |
| `angry_swipe` | 4 | trop caressé |
| `dragged` | 2 | tenu par la peau du cou |
| `fall` | 2 | chute |
| `land` | 3 | réception |
| `groom` | 6 | toilette |
| `eat` | 4 | mange dans la gamelle |
| `look_up` | 3 | regarde le curseur |
| `meow` | 3 | miaule |
| `climb` | 4 | grimpe le long d'une fenêtre |
| `jump` | 2 | bond sur le laser ou la pelote |
| `swat` | 3 | coup de patte dans la pelote et le pompon |
| `scratch` | 6 | se fait les griffes, debout contre le poteau |
| `watch` | 4 | observe (du haut de l'arbre), la queue qui bat |
| `basket_back` / `basket_front` | 1 + 1 | le panier, dessiné derrière et devant le chat couché |

Un dessin fait à la main, avec plus de frames, rendrait Pixel encore plus vivant, en particulier `walk`, `run` et `sleep`, qu'on voit le plus.

## Où trouver de vrais sprites

1. **Packs** sur itch.io ou OpenGameArt (recherche « cat sprite pixel art »). **Vérifie la licence** : CC0, c'est idéal ; CC-BY oblige à créditer l'auteur ; certaines licences interdisent la redistribution.
2. **Dessin maison** dans Aseprite : le 32×32 reste accessible, même pour un débutant.
3. **Commande à un pixel artist** (itch.io, r/PixelArt « for hire », Fiverr). Compter quelques dizaines à quelques centaines d'euros selon le nombre de frames.

## Sons

Les sons sont **synthétisés** en WebAudio dans `src/sound.ts` : il n'y a aucun fichier audio, donc aucune licence à vérifier.
- `meow` : miaou ;
- `startPurr` / `stopPurr` : ronronnement ;
- `hiss` : feulement ;
- `crunch` : croquettes ;
- `pat` : coup de patte dans la pelote ou le pompon ;
- `scratch` : griffes sur le sisal.

Pour passer à de vrais enregistrements, remplace le contenu de ces méthodes par la lecture de fichiers (`assets/sounds/*.ogg`, par exemple depuis freesound.org, en CC0 de préférence). Garde un volume bas par défaut.
