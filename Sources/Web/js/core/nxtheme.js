// Construction / lecture / validation de fichiers .nxtheme (SARC compressé Yaz0).
import { yaz0Encode, yaz0Decode, sarcPack, sarcUnpack } from './binary.js';
import { TARGETS, NX_VERSION, SYS_DEF, paneDefs, iconsFor } from './targets.js';

const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b);
const r3 = v => Math.round(v * 1000) / 1000;

export function paneChanged(s) { return s && (s.dx || s.dy || s.sx !== 1 || s.sy !== 1 || s.rot || !s.vis || s.color); }

// Génère le layout.json (format LayoutPatch) à partir de l'état d'un onglet, fusionné avec un layout importé.
export function buildLayout(t, st, meta) {
  const out = st.imported ? JSON.parse(JSON.stringify(st.imported)) : {};
  out.PatchName ??= meta.name; out.AuthorName ??= meta.author || ''; out.TargetName ??= TARGETS[t].szs; out.ID ??= 'sts_' + meta.id + '_' + t; out.Files ??= [];
  let n = 0;
  const upsert = (file, pane, props) => {
    let f = out.Files.find(x => x.FileName === file); if (!f) out.Files.push(f = { FileName: file, Patches: [] });
    f.Patches ??= [];
    let p = f.Patches.find(x => x.PaneName === pane); if (!p) f.Patches.push(p = { PaneName: pane });
    Object.assign(p, props); n++;
  };
  for (const d of paneDefs(t, st)) {
    const s = st.sys[d.key]; if (!paneChanged(s)) continue;
    const p = {};
    const cal = d.approx && !s.bok; // origine étalonnée, sauf si une origine exacte (dump) a été enregistrée
    if (s.dx || s.dy) p.Position = { X: r3((cal ? d.bx : s.bx) + s.dx), Y: r3((cal ? d.by : s.by) - s.dy), Z: 0 };
    if (s.sx !== 1 || s.sy !== 1) p.Scale = { X: r3(s.sx), Y: r3(s.sy) };
    if (s.rot) p.Rotation = { X: 0, Y: 0, Z: r3(-s.rot) };
    if (!s.vis) p.Visible = false;
    if (s.color) p.ColorTL = p.ColorTR = p.ColorBL = p.ColorBR = s.color.replace('#', '').toUpperCase().padEnd(8, 'F');
    upsert(d.file, d.pane, p);
  }
  for (const ic of iconsFor(t, meta.firmware)) { const sc = st.iconScale?.[ic.name]; if (sc && sc !== 1 && st.icons[ic.name]) upsert(ic.file, ic.pane, { Scale: { X: r3(sc), Y: r3(sc) } }); }
  return (n || st.imported) ? out : null;
}

// parts : { image?:Uint8Array(jpg), layout?:obj, common?:obj, icons?:{nom:Uint8Array(png)}, preview?:Uint8Array(png) }
export function buildNxtheme(t, meta, parts) {
  const info = { Version: NX_VERSION, ThemeName: meta.name, Author: meta.author || '', Target: t, LayoutInfo: parts.layout ? `${parts.layout.PatchName || ''} by ${parts.layout.AuthorName || ''}` : '' };
  const files = { 'info.json': enc(JSON.stringify(info, null, 2)) };
  if (parts.image) files['image.jpg'] = parts.image;
  if (parts.layout) files['layout.json'] = enc(JSON.stringify(parts.layout, null, 2));
  if (parts.common) files['common.json'] = enc(JSON.stringify(parts.common, null, 2));
  if (parts.preview) files['preview.png'] = parts.preview;
  for (const [k, v] of Object.entries(parts.icons || {})) files[k + '.png'] = v;
  return yaz0Encode(sarcPack(files));
}

export function jpegInfo(b) { // { w, h, progressive }
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], progressive: m !== 0xc0 && m !== 0xc1 };
    i += 2 + len;
  }
  return null;
}
export function pngInfo(b) {
  if (b.length < 24 || b[0] !== 0x89 || b[1] !== 0x50 || b[2] !== 0x4e || b[3] !== 0x47) return null;
  const dv = new DataView(b.buffer, b.byteOffset); return { w: dv.getUint32(16), h: dv.getUint32(20) };
}

// Relit un .nxtheme produit et vérifie chaque contrainte connue de NXThemes Installer. Retourne [{lvl:'err'|'warn'|'ok', msg}].
export function validateNxtheme(bytes, fw = 20) {
  const R = [], err = m => R.push({ lvl: 'err', msg: m }), warn = m => R.push({ lvl: 'warn', msg: m });
  let files;
  try { files = sarcUnpack(yaz0Decode(bytes)); } catch (e) { err('Conteneur illisible : ' + e.message); return R; }
  if (!files['info.json']) { err('info.json manquant'); return R; }
  let info; try { info = JSON.parse(dec(files['info.json'])); } catch { err('info.json invalide'); return R; }
  const T = TARGETS[info.Target];
  if (!T || T.jsonOnly) err('Cible inconnue : ' + info.Target);
  if (!info.ThemeName?.trim()) err('Le nom du thème est vide');
  if (!info.Author?.trim()) warn("Aucun auteur renseigné");
  if (!(info.Version > 0) || info.Version > NX_VERSION) err('Version de format non prise en charge : ' + info.Version);
  const img = files['image.jpg'];
  if (img) {
    const j = jpegInfo(img);
    if (!j) err('image.jpg : JPEG invalide'); else {
      if (j.progressive) err('image.jpg : encodage progressif non supporté');
      if (j.w !== 1280 || j.h !== 720) err(`image.jpg : ${j.w}x${j.h} au lieu de 1280x720`);
    }
  }
  for (const k of ['layout.json', 'common.json']) if (files[k]) {
    try {
      const l = JSON.parse(dec(files[k]));
      if (!Array.isArray(l.Files)) err(k + ' : champ "Files" manquant');
      else for (const f of l.Files) { if (!f.FileName) err(k + ' : FileName manquant'); for (const p of f.Patches || []) if (!p.PaneName) err(k + ' : PaneName manquant dans ' + f.FileName); }
      if (k === 'layout.json' && l.TargetName && T && l.TargetName !== T.szs) warn(`layout.json vise ${l.TargetName} alors que la partie utilise ${T.szs}`);
    } catch { err(k + ' : JSON invalide'); }
  }
  if (files['common.json'] && T && !T.common) err('common.json non autorisé pour la partie ' + info.Target);
  if (files['preview.png']) { const p = pngInfo(files['preview.png']); if (!p || p.w !== 1280 || p.h !== 720) err('preview.png doit être un PNG 1280x720'); }
  const known = new Set(['info.json', 'image.jpg', 'image.dds', 'layout.json', 'common.json', 'preview.png']);
  for (const name of Object.keys(files)) {
    if (known.has(name)) continue;
    const ic = iconsFor(info.Target, 99).find(i => i.name + '.png' === name);
    if (!ic) { err(name + ' : texture non supportée pour cette partie'); continue; }
    const p = pngInfo(files[name]);
    if (!p || p.w !== ic.w || p.h !== ic.h) err(`${name} : doit mesurer ${ic.w}x${ic.h}`);
    if (ic.fw > +fw) warn(`${name} : nécessite le firmware ${ic.fw}.0 ou plus`);
  }
  if (!img && !files['layout.json'] && Object.keys(files).length === 1) warn('Thème vide : aucune image, icône ni layout');
  if (+fw >= 20) warn('Firmware 20.0+ : utilisez la dernière version de NXThemes Installer ; certains layouts anciens exigent des correctifs.');
  if (!R.some(r => r.lvl === 'err')) R.unshift({ lvl: 'ok', msg: `Conteneur valide (${Object.keys(files).join(', ')})` });
  return R;
}

// Avertissements au niveau projet (avant export).
export function validateTab(t, st, meta) {
  const R = [];
  for (const d of paneDefs(t, st)) { const s = st.sys[d.key] || SYS_DEF; if ((s.dx || s.dy) && !s.bok && !d.approx) R.push({ lvl: 'warn', msg: `${d.pane} : position exportée à partir d'une origine non vérifiée (${s.bx}, ${s.by}). Renseignez la position d'origine du panneau.` }); if (d.custom && !d.known && paneChanged(s)) R.push({ lvl: 'warn', msg: `${d.pane} : panneau personnalisé, existence non vérifiée dans ${d.file}` }); }
  if (st.layers.some(l => l.vis && /\.(gif|mp4)$/i.test(l.src || ''))) R.push({ lvl: 'warn', msg: 'GIF/MP4 : le format NXTheme ne gère pas les animations, seule une image fixe est exportée.' });
  return R;
}

// Lecture d'un .nxtheme (compression Yaz0 facultative) : manifeste, layouts et fichiers bruts.
export function parseNxtheme(bytes) {
  const raw = String.fromCharCode(...bytes.subarray(0, 4)) === 'Yaz0' ? yaz0Decode(bytes) : bytes, files = sarcUnpack(raw);
  if (!files['info.json']) throw new Error('info.json manquant');
  const txt = k => files[k] ? dec(files[k]) : null;
  return { info: JSON.parse(txt('info.json')), layoutJson: txt('layout.json'), commonJson: txt('common.json'), files };
}
