# Format NXTheme et layouts (référence interne)

Source : code de SwitchThemeInjector (`NxThemeTool/NxTheme.cs`, `SwitchThemesCommon`), consulté le 2026-11-10.

## Conteneur `.nxtheme`
Archive **SARC** (little-endian, clé de hash `0x65`, entrées triées par hash) compressée **Yaz0**. Fichiers :

| Fichier | Contenu |
|---|---|
| `info.json` | `Version` (17), `ThemeName`, `Author`, `Target`, `LayoutInfo` |
| `image.jpg` ou `image.dds` | fond 1280×720 ; JPEG **non progressif** ou DDS DXT1 |
| `layout.json` | patch de layout (optionnel) |
| `common.json` | patch de `common.szs` — parties `home`, `user`, `psl` seulement |
| `preview.png` | aperçu 1280×720 (optionnel) |
| `<icône>.png` / `.dds` | icônes ; PNG ou DDS DXT1/3/4/5, taille exacte, JPG interdit |

## Parties (`Target`)
`home` ResidentMenu.szs · `lock` Entrance.szs · `apps` Flaunch.szs · `set` Set.szs · `news` Notification.szs · `user` MyPage.szs · `psl` Psl.szs

## Icônes
`home` (64×56) : `album`, `news`, `shop`, `controller`, `settings`, `power`, `nso` (fw ≥ 11), `card`, `share` (fw ≥ 20). `lock` (184×168) : `lock`.

## Layout JSON (LayoutPatch)
```json
{ "PatchName": "", "AuthorName": "", "TargetName": "ResidentMenu.szs", "ID": "",
  "Files": [ { "FileName": "blyt/RdtBase.bflyt",
    "Patches": [ { "PaneName": "N_GameRoot", "Position": {"X":0,"Y":0,"Z":0}, "Rotation": {"X":0,"Y":0,"Z":0},
                   "Scale": {"X":1,"Y":1}, "Size": {"X":0,"Y":0}, "Visible": true,
                   "ColorTL": "RRGGBBAA", "ColorTR": "", "ColorBL": "", "ColorBR": "" } ] } ] }
```
Les valeurs **remplacent** celles du panneau (absolues, repère bflyt : origine au centre, Y vers le haut). Autres champs existants non générés par l'outil : `Anims`, `Materials`, `AddGroups`, `PushBackPanes`, `PullFrontPanes`, `UsdPatches`, `OriginX/Y` (conservés tels quels lors d'un import).

## Correspondance éditeur → export
- Décalage écran (dx, dy) → `Position = (origineX + dx, origineY − dy)` ; rotation écran horaire → `Rotation.Z = −angle`.
- Les noms de panneaux prédéfinis proviennent des layouts fournis avec NxThemeTool. Aucune position d'origine n'est embarquée.

## Format projet `.stsproj`
JSON : `{ fmt, id, name, author, description, firmware, preview, common, tabs: { <partie>: { bg, useBg, layers[], sys{}, icons{}, iconPad{}, iconScale{}, custom[], imported, games[] } } }`.
