# 🐈 Desktop Cat — un chat qui vit sur ton bureau

> Nom de code provisoire. Le chat aussi a besoin d'un nom (idées : Miso, Pixel, Mochi, Biscotte…).

## La vision

Un petit chat animé qui **vit sur l'écran Windows**, par-dessus les autres fenêtres :
- il **se balade** le long de la barre des tâches, s'assoit, se lèche, s'étire ;
- il **dort** (surtout quand tu ne touches plus à l'ordi, ou la nuit) ;
- on peut **interagir** avec lui : le caresser, l'attraper et le déposer ailleurs, jouer avec la souris, le nourrir ;
- il est **toujours au premier plan**, mais **sans jamais gêner** : les clics passent à travers lui sauf sur le chat, il ne vole jamais le focus clavier ;
- on peut le **réduire / le cacher** depuis une icône dans la zone de notification (systray) ou un raccourci clavier.

## Est-ce réalisable ?

**Oui, sans difficulté majeure.** C'est un genre d'application qui existe depuis longtemps (les « desktop pets »). Toutes les briques techniques nécessaires existent sous Windows :

| Besoin | Faisable ? | Comment |
|---|---|---|
| Fenêtre transparente sans bordure | ✅ | Option native de Tauri / Electron / Godot |
| Toujours au premier plan | ✅ | `always_on_top` |
| Clics qui traversent la fenêtre | ✅ | `set_ignore_cursor_events` / `WS_EX_TRANSPARENT` |
| Ne pas voler le focus | ✅ | `focusable(false)` / `WS_EX_NOACTIVATE` |
| Pas d'icône dans la barre des tâches | ✅ | `skip_taskbar(true)` |
| Icône systray + menu | ✅ | Intégré à Tauri v2 |
| Détecter l'inactivité de l'utilisateur | ✅ | API Win32 `GetLastInputInfo` |
| Marcher sur le bord des fenêtres | ✅ (avancé) | API Win32 `EnumWindows` / `GetWindowRect` |
| Se cacher pendant un jeu plein écran | ✅ | `SHQueryUserNotificationState` |

Le vrai défi n'est **pas technique** : c'est **les graphismes** (les sprites animés du chat). Voir [docs/05-assets-animations.md](docs/05-assets-animations.md).

## Lancer le projet

Prérequis : Node 20+, Rust (rustup, toolchain MSVC), Visual Studio Build Tools (charge « Développement Desktop en C++ »), WebView2 (déjà présent sous Windows 11).

```bash
npm install
npm run tauri dev     # lance le chat en mode développement
npm run tauri build   # installeur : src-tauri/target/release/bundle/nsis/Desktop Cat_0.1.0_x64-setup.exe
npm test              # tests unitaires (Vitest)
npm run sprites       # régénère la spritesheet placeholder (assets/sprites/)
```

Le chat apparaît au-dessus de la barre des tâches.

- **Clic** : caresse (ronronne). Trop de caresses d'affilée → coup de patte.
- **Double-clic** : miaou. **Glisser** : on l'attrape ; lâché avec élan, il est lancé.
- **Pelote** : attrape-la et lance-la ; elle rebondit, roule, tombe des fenêtres. Il la poursuit, la frappe de la patte, et bondit si tu la fais pendre au-dessus de lui.
- Il se promène sur le **bord supérieur des fenêtres** (lâche-le dessus, ou il grimpe tout seul), et tombe si la fenêtre bouge ou se ferme.
- **Clic droit** sur le chat ou **systray** : Nourrir, Jouer au laser (1 min), Lancer une pelote, Panier (ne pas déranger 30 min), Taille (×2/×3/×4), Pelage, Sons, Lancer au démarrage, Cacher… Survoler l'icône systray affiche ses jauges.
- **Raccourci global** Cacher / Afficher : `Ctrl+Alt+M`, ou `Ctrl+Alt+Shift+M` / `Ctrl+Alt+K` si déjà pris par une autre app (le menu systray indique celui retenu).
- Il **se cache tout seul** quand une app est en plein écran (jeu, film, présentation).
- Relancer l'app alors qu'elle tourne déjà réaffiche simplement le chat (instance unique).
- Ses jauges (énergie, faim, humeur, ennui) et réglages sont sauvegardés dans `%APPDATA%/fr.desktopcat.app/settings.json`.

**Remplacer les sprites** : exporter depuis Aseprite (PNG + JSON « array », un tag par animation, frames 32×32) vers `assets/sprites/cat.png` et `cat.json`. Les noms des tags attendus sont listés dans [docs/05-assets-animations.md](docs/05-assets-animations.md).

## Sommaire

1. [Idées (toutes, en vrac puis triées)](docs/01-idees.md)
2. [Recommandations (choix de techno, design, pièges)](docs/02-recommandations.md)
3. [Plan technique (architecture, modules, code clé)](docs/03-plan-technique.md)
4. [Roadmap (phases, livrables, critères de fin)](docs/04-roadmap.md)
5. [Assets & animations (liste des sprites, sources)](docs/05-assets-animations.md)

## Décisions à prendre (par toi)

- [ ] Valider la stack recommandée : **Tauri v2 (Rust + TypeScript)** — alternative : Godot 4
- [ ] Style graphique : **pixel art** (recommandé) ou dessin vectoriel/cartoon
- [ ] Origine des sprites : pack gratuit / dessin maison / commande à un artiste
- [ ] Nom du chat et de l'app
- [ ] Un seul chat, ou plusieurs chats possibles ?
