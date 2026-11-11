# Journal des modifications

Toutes les évolutions de Switch Themes Studio (application Windows et site web). Format : [versionnement sémantique](https://semver.org/lang/fr/) — MAJEUR.MINEUR.CORRECTIF. [English version](CHANGELOG.md).

## [1.0.0] — 2026-11-11

Première version publique.

### Application Windows
- **Créateur de thèmes guidé** (écran par défaut, habillage « galaxie », inspiré du créateur Themezer) : nom et auteur, puis un élément par menu de la console (menu cible, disposition de la communauté ou JSON, arrière-plan avec zoom / position / assombrissement, remplacement d'icônes, aperçu en direct), puis téléchargement d'un `.nxtheme` ou création du pack pour la carte SD. Chargement de `.nxtheme` existants. Votre travail est conservé entre deux lancements.
- **Aperçu réel de l'interface de la console** et de la disposition choisie, grâce aux aperçus publiés avec les dispositions Themezer.
- **Fonctionne hors ligne** : les 57 dispositions de la communauté Themezer et leurs aperçus sont intégrés à l'application.
- **Éditeur avancé** (bouton « Éditeur avancé ») : canevas 1280×720 avec 8 onglets ; calques image / forme / texte (déplacement, taille, rotation, opacité, recadrage, alignement, répartition, verrouillage, masquage, duplication, ordre) ; boutons système du Home Menu et du verrouillage déplaçables, redimensionnables ou supprimables (exportés en patchs de layout) ; navigateur de panneaux pour tous les menus ; import de dumps `.szs` pour des positions exactes ; galerie de dispositions ; bibliothèque de médias ; projets (`.stsproj`) avec sauvegarde automatique, récupération après plantage et annuler / rétablir ; grille, magnétisme, zoom, plein écran, comparaison avec l'original, mode test interactif.
- **Installateur** (`SwitchThemeStudio-Setup.exe`) : installation par utilisateur sans droits administrateur, raccourcis menu Démarrer et Bureau, entrée dans *Applications* de Windows pour la désinstallation.
- **Notification de mise à jour** : au lancement, l'application consulte GitHub ; quand une version plus récente est publiée, elle affiche les nouveautés et propose de la télécharger et de l'installer, puis redémarre sur la nouvelle version.
- Barre de titre aux couleurs de l'application, nouvelle icône.
- Vrai export `.nxtheme` (SARC + Yaz0, format v17) avec validation avant écriture : taille et encodage de l'image, tailles des icônes, fichiers autorisés par menu, structure des layouts, firmware requis.

### Site web
- Version en ligne du créateur de thèmes (même code que l'application), en anglais et en français, avec téléchargement en `.nxtheme` ou en pack `.zip` pour la carte SD. Rien n'est envoyé.
- Page d'accueil avec téléchargements, guide d'installation, avertissement et crédits ; pages de documentation pour la version, le changelog, le README et la licence, en anglais et en français.

### Étalonnage sur console
- Boutons d'applets, icônes de profil, bloc heure / Wi-Fi / batterie et bouton HOME du verrouillage : positions exportées étalonnées sur une vraie console (environ ±15 px). Le bloc heure grandit depuis son bord droit, comme sur la console.
- Aperçu de l'écran de verrouillage refait d'après une vraie console (tuiles d'actualités, bouton « À la une », bouton HOME « Continuer »).
- Avertissement quand un GIF ou une vidéo est utilisé : la console n'affiche qu'une image fixe.

### Technique
- Hôte Windows : .NET 8, WinForms + WebView2 ; un seul exe autonome (interface et dispositions intégrées) qui sert d'installateur quand son nom contient « Setup ».
- Moteur `.nxtheme` en JavaScript pur sans dépendance (SARC, Yaz0, lecteur BFLYT, validation), commun à l'application et au site.
- Tests automatisés (Node) et test de bout en bout (`--smoke`) ; le site est publié par GitHub Pages à chaque push.
- Licence : GPL-3.0. Dispositions de la communauté : MPL-2.0.
