# 04 — Roadmap

## Phase 0 — Spike technique (½ à 1 jour)
**But : lever le seul vrai risque technique avant tout le reste.**
- [x] Projet Tauri v2 + Vite + TS initialisé
- [x] Fenêtre 128×128 transparente, sans bordure, always-on-top, hors barre des tâches, non focusable
- [x] Un carré (ou sprite placeholder) qui traverse l'écran en bas en déplaçant la fenêtre
- [x] Icône systray avec « Quitter »

✅ **Terminé quand** : le déplacement est fluide, cliquer à côté du chat atteint bien l'app en dessous, cliquer sur le chat ne vole pas le focus de la fenêtre active.
❌ Si saccades → tester le déplacement piloté côté Rust, sinon approche overlay.

## Phase 1 — MVP « il est vivant » (3–5 jours)
- [x] Chargement spritesheet + animations (placeholder acceptable)
- [x] États : IDLE, WALK, LIE_DOWN, SLEEP, WAKE_UP
- [x] Marche sur le bas de la zone de travail, demi-tour aux bords
- [x] Clic = caresse (ronronne + cœur)
- [x] Drag & drop + chute avec gravité + atterrissage
- [x] Systray : Cacher/Afficher, Quitter
- [x] Brain v0 : tirage aléatoire pondéré simple

✅ **Terminé quand** : tu le laisses tourner une journée de travail et il ne t'a ni gêné, ni ennuyé.

## Phase 2 — Personnalité (3–4 jours)
- [x] Jauges (énergie, faim, humeur, ennui) + Utility AI
- [x] Sieste quand l'utilisateur est inactif, rythme jour/nuit
- [x] GROOM, RUN/zoomies, regarder le curseur
- [x] Nourrir (gamelle) via systray / clic droit
- [x] Persistance des jauges et réglages
- [x] Sons (ronronnement, miaou) + réglage on/off

## Phase 3 — Confort & intégration (2–3 jours)
- [x] Masquage auto en plein écran
- [x] Raccourci global
- [x] Lancement au démarrage, instance unique
- [x] Mode panier / « ne pas déranger »
- [x] Taille réglable, DPI et multi-écrans robustes
- [x] Installeur

🎉 **= Version 1.0**

## Phase 4 — Le chat explore (P2)
- [x] Marcher sur le bord supérieur des fenêtres (+ escalade, lancer avec élan)
- [x] Tomber quand la fenêtre bouge/se ferme
- [x] Passer d'un écran à l'autre (couvert par tests, pas testé en vrai)
- [x] Mode jeu laser (CHASE)
- [x] Pelote avec physique (lancer, rebonds, roulement ; il la poursuit et la frappe)
- [x] Pelages (palettes)

## Phase 5 — Bonus (P3)
- Plusieurs chats, rappels de pause/Pomodoro, réactions système, bulles de texte…

---

### Estimation totale v1.0 : **~2 à 3 semaines** à temps partiel (hors création des sprites).
