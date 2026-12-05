# 🐈 Desktop Cat — voici Pixel

**Pixel est un petit chat roux en pixel art qui vit sur ton bureau Windows.**

Il se promène au-dessus de la barre des tâches, grimpe sur tes fenêtres et sur son arbre à chat, fait la sieste quand tu t'absentes, réclame à manger, chasse le laser, les papillons, et joue à la pelote. Il reste toujours au premier plan **sans jamais te gêner** : les clics passent à côté de lui, il ne vole jamais le focus clavier, et il disparaît tout seul quand tu lances un jeu ou un film en plein écran.

Léger (installeur de moins de 2 Mo), sans compte, sans connexion, sans publicité.

---

## Ce qu'il sait faire

### 🐾 Il vit sa vie
- Il **marche**, s'assoit, **fait sa toilette**, regarde ton curseur passer, pique des **sprints** (« zoomies ») quand il déborde d'énergie.
- Il a des **jauges** (énergie, faim, humeur, ennui) qui guident ses choix : rien n'est scripté, il décide lui-même de ce qu'il fait.
- Il **s'endort** quand il est fatigué, plus volontiers le soir et la nuit, et dès que tu quittes ton ordinateur. Il se réveille en bâillant et en s'étirant.
- Quand il a faim, il **miaule** pour te le faire savoir.
- Au premier lancement, **il se présente** dans une bulle et t'explique comment jouer avec lui (à revoir via « Aide… »).
- Il se souvient de tout : ses jauges sont sauvegardées. S'il ne t'a pas vu depuis deux jours, il aura faim en te retrouvant.

### 🪟 Il explore ton écran
- Il a **son arbre à chat**, posé sur le bureau, dans un coin de l'écran. L'arbre reste **derrière tes fenêtres** : il ne gêne jamais, et Pixel ne s'y rend que lorsqu'il est dégagé. Il y saute d'étage en étage, **dort dans le lit tout en haut** (son endroit préféré quand il est fatigué), **se fait les griffes** sur le poteau, **tape le pompon** qui pend, ou **t'observe** de là-haut en suivant ton curseur des yeux.
- Il **grimpe sur le bord supérieur de tes fenêtres** et s'y promène, puis saute en bas.
- Si tu déplaces ou fermes la fenêtre sous ses pattes, il **tombe** et se réceptionne.
- Il passe d'un écran à l'autre si tu en as plusieurs.
- De temps en temps, **un papillon** passe : Pixel le suit, le fixe et bondit pour l'attraper (sans jamais y arriver). S'il dort, le papillon vient parfois se poser sur sa tête.

### 🤲 Tu joues avec lui
| Geste | Réaction |
|---|---|
| **Clic** sur le chat | Une caresse : il ronronne et un cœur apparaît. Trop de caresses d'affilée, et c'est le coup de patte ! |
| **Double-clic** | Il miaule. |
| **Glisser** | Tu l'attrapes par la peau du cou. Lâché avec de l'élan, il est **lancé**. |
| **Nourrir** | Une gamelle apparaît, il court manger. |
| **Jouer au laser** | Pendant une minute, il poursuit ton curseur et bondit dessus. |
| **Lancer une pelote** | Une pelote tombe du ciel. Elle rebondit, roule et tombe des fenêtres. Il la poursuit et la frappe de la patte. Attrape-la pour la lancer, ou fais-la pendre au-dessus de lui : il bondit ! |

### 🤫 Il sait se faire oublier
- **Panier** : il va se coucher pendant 30 minutes (mode « ne pas déranger ») : dans le lit de son arbre à chat, ou dans son panier dans un coin s'il n'a pas d'arbre.
- **Cacher / Afficher** depuis l'icône près de l'horloge, ou avec un **raccourci clavier global** : `Ctrl+Alt+M` (ou `Ctrl+Alt+Shift+M` / `Ctrl+Alt+K` si une autre appli l'utilise déjà ; le menu indique celui qui est actif).
- **Masquage automatique** quand une application est en plein écran (jeu, film, présentation).
- **Lancement au démarrage** de Windows, si tu le souhaites.

### 🎨 Il est à ton goût
- **Six pelages** : roux, noir, gris, blanc, crème, chocolat.
- **Trois tailles** : ×2, ×3, ×4.
- **Arbre à chat** à gauche, à droite, ou pas d'arbre du tout.
- **Sons** (ronronnement, miaous, croquettes, feulement) activables ou non, à volume discret.

Tout se règle par **clic droit sur le chat** ou par **l'icône du chat dans la zone de notification** (à côté de l'horloge). En survolant cette icône, tu vois comment il va et ses jauges.

---

## Installer l'application

1. Récupère le fichier `Desktop Cat_0.1.0_x64-setup.exe` (voir plus bas comment le fabriquer).
2. Double-clique dessus. Pas besoin d'être administrateur.
3. Windows affiche peut-être **« Windows a protégé votre ordinateur »** : c'est normal pour une application qui n'est pas signée par un éditeur payant. Clique sur **Informations complémentaires**, puis sur **Exécuter quand même**.
4. Le chat apparaît au-dessus de la barre des tâches. 🎉

Le fichier `.exe` est autonome : tu peux l'envoyer à n'importe qui sous **Windows 10 ou 11 (64 bits)**.

- **Mettre à jour** : quitte le chat (icône près de l'horloge → Quitter), puis lance le nouvel installeur par-dessus l'ancien. Les réglages et les jauges sont conservés.
- **Désinstaller** : Paramètres Windows → Applications → Applications installées → *Desktop Cat* → Désinstaller.
- **Où sont les données** : `%APPDATA%\fr.desktopcat.app\settings.json` (réglages et jauges). Supprimer ce fichier remet le chat à zéro.

---

## Fabriquer le `.exe` (guide pas à pas)

Ce guide part de zéro et suppose que tu as tout oublié. Toutes les commandes se tapent dans un terminal **PowerShell** (ou le terminal intégré de VS Code).

### Étape 1 — Installer les outils (une seule fois par ordinateur)

Il faut quatre outils :
- **Node.js** fait tourner l'outillage de la partie web (l'affichage du chat).
- **Rust** compile la partie système (fenêtres, icône, raccourcis).
- **Visual Studio Build Tools** fournit le compilateur C++ dont Rust a besoin sous Windows.
- **WebView2** affiche la partie web ; il est déjà présent sous Windows 11.

Copie ces commandes une par une :

```powershell
# 1. Node.js (version LTS)
winget install OpenJS.NodeJS.LTS

# 2. Rust
winget install Rustlang.Rustup

# 3. Compilateur C++ de Microsoft (long : plusieurs Go à télécharger)
winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

> ⚠️ **Ferme complètement VS Code et tous les terminaux, puis rouvre-les.** Sinon, ils ne « voient » pas les outils que tu viens d'installer. C'est la cause n° 1 de l'erreur `cargo ... program not found`. En cas de doute, redémarre l'ordinateur.

Vérifie que tout répond :

```powershell
node -v      # affiche par ex. v22.x.x
npm -v       # affiche par ex. 10.x.x
cargo -V     # affiche par ex. cargo 1.9x.x
rustup default stable-msvc   # s'assure que Rust utilise le compilateur Microsoft
```

> Sans `winget` ? Installe les outils à la main : [nodejs.org](https://nodejs.org) (bouton LTS), [rustup.rs](https://rustup.rs), et [Visual Studio Build Tools](https://visualstudio.microsoft.com/fr/visual-cpp-build-tools/) en cochant la charge de travail **« Développement Desktop en C++ »**.

### Étape 2 — Récupérer les dépendances du projet

Ouvre un terminal **dans le dossier du projet** (celui qui contient ce README), puis lance :

```powershell
cd chemin\vers\desktop-cat   # le dossier du projet
npm install
```

Cette commande crée le dossier `node_modules`. À refaire si tu as supprimé ce dossier ou changé d'ordinateur.

### Étape 3 — (Facultatif) Vérifier que tout va bien

```powershell
npm test
```

Tu dois voir tous les tests en vert (`Tests  77 passed`). Si un test échoue, une modification récente a cassé un comportement du chat.

### Étape 4 — Compiler

> Si le chat tourne déjà (version installée ou version de développement), **quitte-le d'abord** (icône près de l'horloge → Quitter).

```powershell
npm run installer
```

(C'est un raccourci pour `npm run tauri build` : les deux font exactement la même chose.)

- La **première** compilation prend **5 à 15 minutes** : Rust compile toutes ses bibliothèques. Les suivantes ne prennent qu'une à deux minutes.
- Elle a besoin d'Internet la première fois, pour télécharger l'outil qui fabrique l'installeur (NSIS).
- Des lignes `Compiling ...` défilent, c'est normal. Ça se termine par `Finished 1 bundle at:` suivi du chemin de l'installeur.

> ℹ️ Pas besoin de lancer `npm run build` avant : `npm run installer` le fait tout seul. `npm run build` ne fabrique que la partie web (dossier `dist/`), pas le `.exe`.

### Étape 5 — Récupérer le `.exe`

L'installeur se trouve ici :

```
src-tauri\target\release\bundle\nsis\Desktop Cat_0.1.0_x64-setup.exe
```

C'est **ce fichier-là** qu'on installe ou qu'on partage. Pour ouvrir le dossier directement :

```powershell
explorer src-tauri\target\release\bundle\nsis
```

> Le fichier `src-tauri\target\release\desktop-cat.exe` existe aussi. C'est le programme seul, sans installeur. Il fonctionne, mais ne crée ni raccourci ni entrée de désinstallation : préfère le `-setup.exe`.

### Changer le numéro de version

Avant de fabriquer une nouvelle version, augmente le numéro (par ex. `0.1.0` → `0.2.0`) dans **trois fichiers**, à la ligne `version` :
- `package.json`
- `src-tauri/tauri.conf.json`
- `src-tauri/Cargo.toml`

Le nom de l'installeur suit automatiquement (`Desktop Cat_0.2.0_x64-setup.exe`).

### Dépannage

| Problème | Solution |
|---|---|
| `failed to run 'cargo metadata' ... program not found` | Rust n'est pas installé, ou le terminal a été ouvert **avant** son installation. Ferme VS Code et tous les terminaux, puis rouvre-les (ou redémarre). Vérifie avec `cargo -V`. |
| `linker 'link.exe' not found` | Les Visual Studio Build Tools (charge « C++ ») manquent : refais la commande 3 de l'étape 1. |
| `'npm' n'est pas reconnu...` | Node.js n'est pas installé, ou le terminal est trop ancien : même remède que pour `cargo`. |
| `Port 1420 is already in use` (en mode développement) | Une autre session de développement tourne encore. Ferme l'autre terminal, ou tue le processus : `Get-NetTCPConnection -LocalPort 1420 \| ForEach-Object { Stop-Process -Id $_.OwningProcess }`. |
| `Accès refusé` / fichier verrouillé pendant la compilation | Le chat tourne encore : quitte-le, puis relance. |
| `npm run tauri dev` ne montre aucun chat | La version installée tourne déjà : l'application n'accepte qu'une instance à la fois. Quitte-la d'abord. |
| Erreurs étranges après une mise à jour d'outils | Repars d'une base propre : supprime les dossiers `node_modules` et `src-tauri\target`, puis refais `npm install` et `npm run installer`. |

> 💾 **Sauvegarde** : pour archiver le projet, tu peux supprimer `node_modules` (~100 Mo) et `src-tauri\target` (plusieurs Go). Ils se recréent tout seuls avec `npm install` et `npm run installer`.

---

## Pour bricoler le chat

```powershell
npm run tauri dev   # lance le chat en mode développement : les modifications du code s'appliquent à chaud
npm test            # tests automatiques (Vitest)
npm run sprites     # redessine les sprites (assets/sprites/) depuis scripts/gen-sprites.mjs
```

En mode développement, le terminal affiche un journal de ce que fait le chat (lignes `[cat] ...`).

- **Retoucher les dessins** : ils sont décrits pixel par pixel dans `scripts/gen-sprites.mjs` ; `node scripts/gen-sprites.mjs --preview dossier` produit en plus des aperçus agrandis. Pour des dessins faits dans Aseprite : exporte (PNG + JSON « Array », un tag par animation, frames 32×32) vers `assets/sprites/cat.png` et `cat.json`. Les animations attendues sont listées dans [docs/sprites-et-sons.md](docs/sprites-et-sons.md).
- **Changer l'icône de l'application** : `npx tauri icon chemin\vers\image.png` (image carrée, 1024×1024 idéalement).

### Documentation
- [Architecture](docs/architecture.md) : comment le code est organisé, et pourquoi.
- [Sprites et sons](docs/sprites-et-sons.md) : les animations, leur format, comment les remplacer.
- [Idées pour la suite](docs/idees.md) : ce qui pourrait venir ensuite.

Stack : **Tauri v2** (Rust) + **TypeScript** + **Canvas 2D**, pour Windows 10/11.
