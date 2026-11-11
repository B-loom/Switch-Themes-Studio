// Traduction anglaise de l'éditeur (dont le texte source est en français) : chaque texte affiché est remplacé à la volée.
const EXACT = {
  'Menu': 'Menu', 'Disposition': 'Layout', 'ou': 'or', 'Arrière-plan': 'Background', 'Assombrir': 'Darken', 'Retirer': 'Remove', 'Dupliquer': 'Duplicate',
  'Supprimer': 'Delete', 'Vérifier': 'Check', 'Auteur': 'Author', 'Tout effacer': 'Clear all', 'Annuler': 'Cancel', 'Effacer': 'Clear', 'Fermer': 'Close',
  'Nom & auteur': 'Name & author', 'Nom du thème *': 'Theme name *', 'Mon thème galaxie': 'My galaxy theme', 'Votre pseudo': 'Your nickname',
  "Remplacements d'icônes": 'Icon replacements', 'Télécharger et tester': 'Download and test', "Repartir d'un thème vide ?": 'Start over with an empty theme?',
  'Thème enregistré': 'Theme saved', 'Image illisible': 'Unreadable image', 'Lecture impossible': 'Cannot read the file', 'Encodage impossible': 'Encoding failed',
  'Aucune icône remplaçable pour ce menu.': 'No replaceable icon for this menu.', 'Créez votre thème Nintendo Switch': 'Create your Nintendo Switch theme',
  "Par défaut (disposition d'origine)": 'Default (original layout)', 'Manettes': 'Controllers', 'Veille': 'Sleep', 'Cartes de jeu virtuelles': 'Virtual game cards',
  'Icône HOME du verrouillage': 'Lock screen HOME icon', 'Disposition invalide.': 'Invalid layout.',
};
const PHRASES = [
  ['⤒ Charger des NXThemes', '⤒ Load NXThemes'], ['Ressources — un élément par menu de la console', 'Resources — one item per console menu'],
  ['＋ Ajouter un autre menu', '＋ Add another menu'], ['📦 Créer le pack pour la carte SD', '📦 Download the SD card pack'],
  ["Copiez le dossier « themes » à la racine de la carte SD, puis installez avec NXThemes Installer (emuMMC conseillé). Rien n'est envoyé ni installé automatiquement.", 'Copy the "themes" folder to the root of your SD card, then install with NXThemes Installer (emuMMC recommended). Nothing is uploaded or installed automatically.'],
  ['Le pack est téléchargé en .zip : décompressez-le et copiez le dossier « themes » à la racine de la carte SD, puis installez avec NXThemes Installer (emuMMC conseillé).', 'The pack downloads as a .zip: extract it, copy the "themes" folder to the root of your SD card, then install with NXThemes Installer (emuMMC recommended).'],
  ['Dispositions de la communauté Themezer (2 rangées de jeux, etc.). Prenez la variante (v20) pour un firmware 20.0 ou plus.', 'Community layouts from Themezer (two rows of games, etc.). Pick the (v20) variant for firmware 20.0 or later.'],
  [". Aperçu réel fourni par Themezer quand il existe (vos icônes remplacées n'y figurent pas).", '. Real preview provided by Themezer when available (your replaced icons are not shown in it).'],
  ['✔ Disposition : ', '✔ Layout: '], ["Cliquez ou déposez une image pour remplacer l'arrière-plan", 'Click or drop an image to replace the background'],
  ['Cliquez ou déposez une image (JPG, PNG, WEBP) — recadrée en 1280×720', 'Click or drop an image (JPG, PNG, WEBP) — cropped to 1280×720'],
  ['Écran de verrouillage', 'Lock screen'], ['Toutes les applications', 'All apps'], ['Profil utilisateur', 'User page'], ['Autres (sélection du joueur)', 'Player selection'],
  ['Paramètres', 'Settings'], ['Actualités', 'News'], ['Élément ', 'Item '], [' élément(s)', ' item(s)'], ['⬇ Télécharger ', '⬇ Download '], [' Ko', ' KB'], [' — enregistré', ' — saved'],
  ['Conteneur valide (', 'Valid container ('], ['Aucun auteur renseigné', 'No author set'],
  ['Firmware 20.0+ : utilisez la dernière version de NXThemes Installer ; certains layouts anciens exigent des correctifs.', 'Firmware 20.0+: use the latest NXThemes Installer; some older layouts need fixes.'],
  ['Conteneur illisible : ', 'Unreadable container: '], ['info.json manquant', 'info.json missing'], ['info.json invalide', 'invalid info.json'], ['Cible inconnue : ', 'Unknown target: '],
  ['Le nom du thème est vide', 'The theme name is empty'], ['Version de format non prise en charge : ', 'Unsupported format version: '], ['JPEG invalide', 'invalid JPEG'],
  ['encodage progressif non supporté', 'progressive encoding is not supported'], [' au lieu de ', ' instead of '], ['JSON invalide', 'invalid JSON'],
  ['champ "Files" manquant', '"Files" field missing'], ['PaneName manquant dans ', 'PaneName missing in '], ['FileName manquant', 'FileName missing'],
  ['common.json non autorisé pour la partie ', 'common.json is not allowed for the part '], ['preview.png doit être un PNG 1280x720', 'preview.png must be a 1280x720 PNG'],
  [' : texture non supportée pour cette partie', ': texture not supported for this part'], [' : doit mesurer ', ': must be '], [' : nécessite le firmware ', ': requires firmware '],
  ['.0 ou plus', '.0 or later'], ['Thème vide : aucune image, icône ni layout', 'Empty theme: no image, icon or layout'], [' vise ', ' targets '], [' alors que la partie utilise ', ' but the part uses '],
  ['Donnez un nom au thème (étape 1).', 'Give your theme a name (step 1).'], [' est vide : ajoutez un arrière-plan, une disposition ou une icône.', ' is empty: add a background, a layout or an icon.'],
  ['Cette disposition ne fournit pas de fichier layout.json.', 'This layout has no layout.json file.'],
  ['Ce fichier n\'est pas une disposition (champ "Files" absent).', 'This file is not a layout (no "Files" field).'], ['Disposition invalide (champ "Files" absent).', 'Invalid layout (no "Files" field).'],
  [' : fichier non reconnu.', ': unrecognised file.'], [' : fond au format DDS non repris', ': DDS background not imported'],
  ['Disposition « ', 'Layout “'], [' » appliquée', '” applied'], [' thème(s) chargé(s)', ' theme(s) loaded'], [' fichier(s) dans le pack', ' file(s) in the pack'],
  ['JSON common chargé', 'JSON common loaded'], ['JSON chargé', 'JSON loaded'], ["Fonction disponible uniquement dans l'application Windows.", 'Only available in the Windows app.'],
  ["Projet créé par Claude (IA d'Anthropic). Projet original : ", "Project created by Claude (Anthropic's AI). Original project: "], [' — en particulier son ', ' — especially its '],
  ['créateur de thèmes', 'theme creator'],
  ["Non affilié à Nintendo ni à Themezer. Fourni « tel quel », sans aucune garantie : l'auteur n'est pas responsable de ce qui pourrait arriver à votre console, vos données ou votre compte. Utilisation à vos risques.",
    'Not affiliated with Nintendo or Themezer. Provided "as is", without any warranty: the author is not responsible for anything that may happen to your console, your data or your account. Use at your own risk.'],
].sort((a, b) => b[0].length - a[0].length);

function tr(s) {
  if (!s || !/[A-Za-zÀ-ÿ]/.test(s)) return s;
  const t = s.trim(); if (EXACT[t]) return s.replace(t, EXACT[t]);
  let r = s; for (const [a, b] of PHRASES) if (r.includes(a)) r = r.split(a).join(b); return r;
}
function walk(n) {
  if (n.nodeType === 3) { if (!n.parentElement?.closest('[lang=fr]')) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } return; }
  if (n.nodeType !== 1 || n.closest('[lang=fr]') || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
  for (const a of ['placeholder', 'title']) if (n.hasAttribute(a)) { const v = tr(n.getAttribute(a)); if (v !== n.getAttribute(a)) n.setAttribute(a, v); }
  n.childNodes.forEach(walk);
}
if (document.documentElement.dataset.lang === 'en') {
  new MutationObserver(ms => ms.forEach(m => m.type === 'characterData' ? walk(m.target) : m.addedNodes.forEach(walk)))
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  walk(document.body);
}
