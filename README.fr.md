# Switch Themes Studio

Créez des thèmes Nintendo Switch personnalisés (`.nxtheme`) pour **NXThemes Installer** — avec une application Windows ou directement dans votre navigateur.

**[⬇ Télécharger l'installateur](https://github.com/B-loom/Switch-Themes-Studio/releases/latest/download/SwitchThemeStudio-Setup.exe)** · [.exe portable](https://github.com/B-loom/Switch-Themes-Studio/releases/latest/download/SwitchThemeStudio.exe) · [Éditeur en ligne](https://b-loom.github.io/Switch-Themes-Studio/create.html) · [Site web](https://b-loom.github.io/Switch-Themes-Studio/) · [English version](README.md)

## Fonctionnalités
- **Tous les menus** : Home Menu, écran de verrouillage, toutes les applications, paramètres, actualités, profil, sélection du joueur.
- **Arrière-plan** : déposez une image, puis zoomez, déplacez et assombrissez-la ; recadrage automatique en 1280×720.
- **Dispositions de la communauté** : les 57 dispositions publiques de Themezer (deux rangées de jeux, menus latéraux…) avec aperçu réel. Intégrées à l'application, elles fonctionnent hors ligne.
- **Remplacement d'icônes** : icônes d'applets (album, eShop, manettes, paramètres, veille, actualités, NSO, cartes de jeu, GameShare) et icône HOME du verrouillage, redimensionnées automatiquement.
- **Vrai export** : de vrais fichiers `.nxtheme` (SARC + Yaz0, format v17), un par menu, ou un pack pour la carte SD. Chaque fichier est reconstruit et relu avant d'être écrit.
- **Chargement de `.nxtheme` existants** pour les modifier.
- **Éditeur avancé** (application Windows uniquement) : calques, placement libre des boutons système, projets, import de dumps `.szs`.
- **Mises à jour automatiques** (application Windows) : voir plus bas.

## Installer l'application Windows
1. Téléchargez **SwitchThemeStudio-Setup.exe** depuis la [dernière version](https://github.com/B-loom/Switch-Themes-Studio/releases/latest).
2. Lancez-le et cliquez sur **Installer**. L'installation se fait pour votre utilisateur uniquement, dans `%LOCALAPPDATA%\Programs\Switch Themes Studio`, sans droits administrateur. Windows SmartScreen peut signaler un éditeur inconnu (l'application n'est pas signée) : choisissez *Informations complémentaires → Exécuter quand même*.
3. Lancez-la depuis le menu Démarrer. Pour la désinstaller : *Paramètres → Applications* ; vos projets (`Documents\Switch Theme Studio`) sont conservés.

Nécessite Windows 10/11 avec le runtime Microsoft Edge WebView2, déjà présent sur un système à jour. Le `SwitchThemeStudio.exe` portable se lance sans rien installer.

## Mises à jour
Au démarrage, l'application consulte la dernière version publiée sur GitHub. Si une version plus récente existe, elle affiche une notification avec les nouveautés et propose de **la télécharger et l'installer** ; l'application redémarre ensuite sur la nouvelle version. Hors ligne, rien ne se passe.

## Utiliser le site web
L'[éditeur en ligne](https://b-loom.github.io/Switch-Themes-Studio/create.html) est le même créateur de thèmes que l'application, dans votre navigateur (anglais ou français). Les thèmes sont fabriqués sur votre ordinateur puis téléchargés ; rien n'est envoyé.

## Installer un thème sur la Switch
1. Créez votre thème, puis téléchargez le pack pour la carte SD (ou un `.nxtheme`).
2. Copiez le dossier `themes` à la racine de la carte SD.
3. Ouvrez **NXThemes Installer** depuis le Homebrew Menu (de préférence sur emuMMC), installez le thème puis redémarrez.

Rien n'est jamais envoyé ni installé automatiquement sur votre console.

## Limites
- La Switch n'accepte qu'une **image fixe** en fond : les GIF et vidéos sont prévisualisés, mais une seule image est exportée.
- L'aperçu est approximatif. Avec une disposition de la communauté, l'aperçu montre la capture fournie par Themezer, sans vos icônes remplacées.
- Le placement libre des boutons (éditeur avancé) est étalonné sur une vraie console à environ ±15 px ; redimensionner, pivoter et masquer sont exacts.
- Testé sur le firmware 20 avec Atmosphère. D'autres firmwares peuvent demander une variante de disposition adaptée.

## Compiler depuis les sources
```
powershell -ExecutionPolicy Bypass -File Build\build.ps1
```
Nécessite le SDK .NET 8+ et Node.js. Produit `Build\dist\SwitchThemeStudio-<version>\SwitchThemeStudio.exe` (portable) et `Build\dist\SwitchThemeStudio-Setup.exe` (le même fichier : il se comporte en installateur quand son nom contient « Setup »).
- Tests : `node Tests\run-tests.mjs` ; test de bout en bout : `SwitchThemeStudio.exe --smoke`.
- Site : `node Build\build-site.mjs` produit `Build\site` ; GitHub Pages le publie à chaque push (`.github/workflows/pages.yml`).
- Dispositions de la communauté : `node Build\fetch-layouts.mjs` met à jour `Assets\layouts`.

## Organisation du projet
- `Sources/App` — hôte Windows (.NET 8, WinForms + WebView2), installateur et mises à jour.
- `Sources/Web` — interface commune à l'application et au site ; `js/core` contient le moteur `.nxtheme` (SARC, Yaz0, validation, layouts).
- `Site` — pages du site (accueil, docs, traduction anglaise de l'éditeur).
- `Assets`, `Build`, `Tests`, `Documentation` (`FORMAT.md` : le format NXTheme).

## Crédits
- Ce projet a été **créé par Claude**, l'IA d'Anthropic.
- Projet original : **[Themezer](https://github.com/ThemezerNX/Themezer)**, et principalement son créateur de thèmes **[themezer.net/create/switch/theme](https://themezer.net/create/switch/theme)**.
- Dispositions et aperçus de la communauté : [ThemezerNX/Layouts](https://github.com/ThemezerNX/Layouts) (MPL-2.0).
- Format `.nxtheme` : [SwitchThemeInjector / NXThemes Installer](https://github.com/exelix11/SwitchThemeInjector) d'exelix11.

## Avertissement
Ce logiciel est fourni **« tel quel », sans aucune garantie**. L'auteur **n'est pas responsable** de ce qui pourrait arriver à votre console, vos données ou votre compte Nintendo (plantages, problèmes de démarrage, bannissement…). Les thèmes personnalisés nécessitent un custom firmware ; utilisez-les à vos risques, idéalement sur emuMMC. Non affilié à Nintendo ni à Themezer. Nintendo Switch est une marque de Nintendo.

## Licence
[GNU GPL v3.0](LICENSE) (résumé en français : [LICENSE.fr.md](LICENSE.fr.md)). Les dispositions de la communauté dans `Assets/layouts` sont distribuées sous Mozilla Public License 2.0 (voir `Assets/layouts/LICENSE-ThemezerNX-Layouts.txt`).
