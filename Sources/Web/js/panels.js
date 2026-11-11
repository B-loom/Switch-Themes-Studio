// Panneau droit : Propriétés, Calques, Icônes, Layout, Historique.
import { S, tab, commit, emit, goto } from './state.js';
import { h, btn, toast, guard, ask } from './ui.js';
import { TARGETS, paneDefs, iconsFor } from './core/targets.js';
import { buildLayout, paneChanged } from './core/nxtheme.js';
import { call } from './host.js';
import { wireFile, originOf, selEls, elements, getSys, editSys, rectOf, moveTo, align, distribute, reorder, delSel, dupSel, fitLayer, isLocked } from './editor.js';
import { pickMedia, thumb } from './media.js';
import { modal } from './ui.js';
import { unb64, join } from './host.js';
import { readSzsLayouts } from './core/bflyt.js';
import { KNOWN } from './core/known-panes.js';

const F = (label, inp, hint) => h('label', { cls: 'f', title: hint || '' }, h('span', {}, label), inp);
const num = (label, val, set, step = 1, hint) => F(label, h('input', { type: 'number', value: +(+val).toFixed(3), step, onchange: e => { const v = parseFloat(e.target.value); if (!isNaN(v)) { set(v); commit('Modifier ' + label); } } }), hint);
const txt = (label, val, set, hint) => F(label, h('input', { value: val, onchange: e => { set(e.target.value); commit('Modifier ' + label); } }), hint);
const chk = (label, val, set) => h('label', { cls: 'f chk' }, h('input', { type: 'checkbox', checked: !!val, onchange: e => { set(e.target.checked); commit('Modifier ' + label); } }), h('span', {}, label));
const col = (label, val, set) => F(label, h('input', { type: 'color', value: (val || '#ffffff').slice(0, 7), onchange: e => { set(e.target.value); commit('Modifier ' + label); } }));
const sec = (title, ...c) => h('section', {}, h('h4', {}, title), c);
const COMPAT = {
  home: ['Image de fond 1280×720, icônes d\'applets, position / échelle / rotation / visibilité des panneaux listés dans « Layout », layout JSON importé.', 'Icônes des jeux (fournies par chaque jeu), polices, sons, fonds animés.'],
  lock: ['Image de fond, icône HOME, panneaux L_BtnResume et N_CntHud, layout JSON importé.', 'Animations, sons.'],
};
const COMPAT_DEF = ['Image de fond 1280×720 et layout JSON (importé ou panneaux personnalisés).', 'Les éléments en pointillés sont un aperçu indicatif : leur position n\'est pas modifiable depuis cet outil sans layout de référence.'];

function alignBar() {
  const b = (l, m, t) => btn(l, () => align(m), 'sm', t);
  return h('div', { cls: 'row wrap' }, b('⇤', 'l', 'Aligner à gauche'), b('↔', 'c', 'Centrer horizontalement'), b('⇥', 'r', 'Aligner à droite'), b('⤒', 't', 'Aligner en haut'), b('↕', 'm', 'Centrer verticalement'), b('⤓', 'b', 'Aligner en bas'));
}
function props() {
  const t = tab(), es = selEls();
  if (!es.length) { const c = COMPAT[S.tab] || COMPAT_DEF; return [sec('Onglet : ' + TARGETS[S.tab].label, F('Thème de base de la console (aperçu)', h('select', { onchange: e => { S.project.base = e.target.value; commit('Thème de base'); } }, [['light', 'Blanc basique'], ['dark', 'Noir basique']].map(([v, l]) => h('option', { value: v, selected: S.project.base === v }, l)))), col('Couleur de fond du thème', t.bg, v => t.bg = v), chk('Exporter cette couleur comme fond (sans calque)', t.useBg, v => t.useBg = v), h('p', { cls: 'dim' }, 'Sans calque ni fond exporté, la console garde son thème de base.')), sec('Modifiable', h('p', { cls: 'ok' }, c[0])), sec('Non compatible', h('p', { cls: 'warn' }, c[1])), h('p', { cls: 'dim' }, 'Sélectionnez un élément dans l\'aperçu. Maj+clic : sélection multiple.')]; }
  if (es.length > 1) {
    const gap = h('input', { type: 'number', value: 20 });
    return [sec(es.length + ' éléments', alignBar()), sec('Espacement', h('div', { cls: 'row wrap' }, btn('Répartir ↔', () => distribute('x', null), 'sm'), btn('Répartir ↕', () => distribute('y', null), 'sm')), F('Écart fixe (px)', gap), h('div', { cls: 'row' }, btn('Appliquer ↔', () => distribute('x', +gap.value), 'sm'), btn('Appliquer ↕', () => distribute('y', +gap.value), 'sm')))];
  }
  const e = es[0], r = rectOf(e);
  if (e.kind === 'layer') {
    const o = e.o, out = [sec('Calque', txt('Nom', o.name, v => o.name = v), chk('Visible', o.vis, v => o.vis = v), chk('Verrouillé', o.lock, v => o.lock = v)),
      sec('Position et taille', h('div', { cls: 'g2' }, num('X', o.x, v => o.x = v), num('Y', o.y, v => o.y = v), num('Largeur', o.w, v => o.w = Math.max(1, v)), num('Hauteur', o.h, v => o.h = Math.max(1, v)), num('Rotation °', o.rot, v => o.rot = v), num('Opacité %', o.op * 100, v => o.op = Math.min(1, Math.max(0, v / 100)), 5)), alignBar())];
    if (o.type === 'image') out.push(sec('Ajustement', h('div', { cls: 'row wrap' }, btn('Remplir', () => fitLayer(o, 'fill'), 'sm'), btn('Contenir', () => fitLayer(o, 'contain'), 'sm'), btn('Étirer', () => fitLayer(o, 'stretch'), 'sm'), btn('Origine', () => fitLayer(o, 'orig'), 'sm'))),
      sec('Recadrage (%)', h('div', { cls: 'g2' }, ['Gauche', 'Haut', 'Droite', 'Bas'].map((l, i) => num(l, o.crop[i] * 100, v => { o.crop[i] = Math.min(0.9, Math.max(0, v / 100)); if (o.crop[i] + o.crop[(i + 2) % 4] > 0.95) o.crop[i] = 0.95 - o.crop[(i + 2) % 4]; }, 1)))),
      sec('Source', F('Fichier', h('input', { value: o.src, readonly: true })), btn('Remplacer…', guard(async () => { const n = await pickMedia(); if (n) { o.src = n; commit('Remplacer l\'image'); } }), 'sm')));
    else out.push(sec('Apparence', col('Couleur', o.color, v => o.color = v), o.type === 'text' ? [F('Texte', h('textarea', { rows: 3, onchange: ev => { o.text = ev.target.value; commit('Modifier le texte'); } }, o.text)), num('Taille', o.size, v => o.size = Math.max(4, v))] : null));
    out.push(h('div', { cls: 'row' }, btn('Dupliquer', dupSel, 'sm'), btn('Supprimer', delSel, 'sm danger')));
    out.push(h('p', { cls: 'dim' }, 'Les calques sont fusionnés dans l\'image de fond exportée : ils apparaissent derrière l\'interface de la console.'));
    return out;
  }
  const d = e.def, s = t.sys[d.key] || { ...getSys(t, d.key), ...originOf(d) }, ed = () => editSys(t, d.key);
  return [sec(d.label, h('p', { cls: 'mono' }, d.file + ' → ' + d.pane), chk('Visible', s.vis, v => ed().vis = v), chk('Verrouillé', s.lock, v => ed().lock = v)),
    sec('Transformation (patch de layout)', h('div', { cls: 'g2' }, num('Décalage X', s.dx, v => ed().dx = v), num('Décalage Y', s.dy, v => ed().dy = v), num('Échelle X', s.sx, v => ed().sx = v, 0.05), num('Échelle Y', s.sy, v => ed().sy = v, 0.05), num('Rotation °', s.rot, v => ed().rot = v)), d.nopv ? null : alignBar()),
    sec('Position d\'origine (bflyt)', h('div', { cls: 'g2' }, num('Origine X', s.bx, v => ed().bx = v), num('Origine Y', s.by, v => ed().by = v)), chk('Origine vérifiée', s.bok, v => ed().bok = v), d.approx ? h('p', { cls: 'warn' }, 'Origine calibrée d\'après une photo de console (± 15 px). Importez un dump pour une valeur exacte.') : null,
      h('p', { cls: 'dim' }, `Le format écrit une position absolue : exportée = origine + décalage → (${s.bx + s.dx}, ${s.by - s.dy}). L'origine est remplie automatiquement quand un dump .szs de votre console est importé (onglet Layout) ; sinon saisissez-la. Échelle, rotation et visibilité sont exactes sans cela.`)),
    d.pane.startsWith('P_') ? sec('Couleur (panneau image)', txt('RRGGBBAA', s.color, v => ed().color = /^#?[0-9a-fA-F]{6,8}$/.test(v) ? v.replace('#', '') : '', 'Vide = inchangé')) : null,
    d.nopv ? h('p', { cls: 'dim' }, 'Ce panneau n\'a pas de représentation dans l\'aperçu ; ses valeurs sont tout de même exportées.') : null,
    h('div', { cls: 'row wrap' }, s.vis ? btn('Supprimer de l\'écran', () => { ed().vis = false; commit('Masquer ' + d.pane); }, 'sm danger', 'Exporte Visible:false : l\'élément disparaît sur la console') : btn('Rétablir', () => { ed().vis = true; commit('Afficher ' + d.pane); }, 'sm'),
      btn('Réinitialiser', () => { delete t.sys[d.key]; commit('Réinitialiser ' + d.pane); }, 'sm'),
      d.custom ? btn('Retirer de la liste', () => { delete t.sys[d.key]; t.custom = t.custom.filter(c => 'c:' + c.file + ':' + c.pane !== d.key); S.sel = []; commit('Retirer ' + d.pane); }, 'sm') : null)];
}
function layers() {
  const t = tab(), rows = elements().filter(e => e.kind === 'layer' || !e.def.nopv).reverse();
  return [h('p', { cls: 'dim' }, 'Du premier plan vers l\'arrière-plan.'), rows.map(e => {
    const L = e.kind === 'layer', o = L ? e.o : getSys(t, e.def.key), set = (k, v) => { (L ? e.o : editSys(t, e.def.key))[k] = v; commit('Calque : ' + e.name); };
    return h('div', { cls: 'lrow' + (S.sel.includes(e.id) ? ' on' : ''), onclick: ev => { S.sel = ev.shiftKey ? [...new Set([...S.sel, e.id])] : [e.id]; emit('sel'); } },
      btn(o.vis ? '👁' : '—', ev => { ev.stopPropagation(); set('vis', !o.vis); }, 'ic', 'Afficher / masquer'), btn(o.lock ? '🔒' : '🔓', ev => { ev.stopPropagation(); set('lock', !o.lock); }, 'ic', 'Verrouiller'),
      h('span', { cls: 'grow' }, e.name), L ? [btn('▲', ev => { ev.stopPropagation(); reorder(e.id, 1); }, 'ic', 'Monter'), btn('▼', ev => { ev.stopPropagation(); reorder(e.id, -1); }, 'ic', 'Descendre')] : h('small', { cls: 'tag' }, 'système'));
  })];
}
function icons() {
  const t = tab(), list = iconsFor(S.tab, S.project.firmware);
  const pick = (obj, k, label) => guard(async () => { const n = await pickMedia(); if (n) { obj[k] = n; commit(label); } });
  const out = list.length ? [h('p', { cls: 'dim' }, 'Convertie automatiquement en PNG à la taille requise lors de l\'export.'), list.map(ic => sec(`${ic.label} — ${ic.w}×${ic.h}`,
    h('div', { cls: 'row' }, t.icons[ic.name] ? thumb(t.icons[ic.name], 'ithumb') : h('div', { cls: 'ithumb empty' }, '∅'), btn('Choisir…', pick(t.icons, ic.name, 'Icône ' + ic.label), 'sm'), t.icons[ic.name] ? btn('Retirer', () => { delete t.icons[ic.name]; commit('Retirer icône'); }, 'sm') : null),
    t.icons[ic.name] ? h('div', { cls: 'g2' }, num('Marge %', (t.iconPad[ic.name] || 0) * 100, v => t.iconPad[ic.name] = Math.min(0.8, Math.max(0, v / 100)), 5, 'Réduit l\'image dans sa zone'), num('Échelle panneau', t.iconScale[ic.name] || 1, v => t.iconScale[ic.name] = Math.max(0.1, v), 0.05, `Patch Scale sur ${ic.pane}`)) : null))]
    : [h('p', { cls: 'warn' }, 'Aucune icône remplaçable pour cette interface dans le format NXTheme.')];
  if (S.tab === 'home') out.push(sec('Icônes de jeux (aperçu uniquement)', h('p', { cls: 'dim' }, 'Les icônes des jeux ne font pas partie des thèmes ; ces images servent seulement à simuler votre bibliothèque.'),
    h('div', { cls: 'row wrap' }, t.games.map(g => thumb(g, 'ithumb'))), h('div', { cls: 'row' }, btn('Ajouter…', guard(async () => { const n = await pickMedia(); if (n) { t.games.push(n); commit('Icône de jeu d\'aperçu'); } }), 'sm'), btn('Vider', () => { t.games = []; commit('Vider les jeux d\'aperçu'); }, 'sm'))));
  return out;
}
const importDump = guard(async () => {
  const f = await call('open', { filter: 'Fichier système Switch (*.szs)|*.szs' }); if (!f?.length) return;
  const files = readSzsLayouts(unb64(await call('read', { path: f[0], b64: true }))), name = f[0].split('\\').pop(), d = { szs: name, files };
  S.dumps[S.tab] = d; await call('write', { path: join(S.info.dumps, S.tab + '.json'), data: JSON.stringify(d) });
  toast(`${name} : ${Object.keys(files).length} layouts lus` + (name.toLowerCase() === TARGETS[S.tab].szs.toLowerCase() ? '' : ` — attention, cet onglet attend ${TARGETS[S.tab].szs}`), 'ok'); emit('sel');
});
// Navigateur : panneaux du dump (positions réelles) ou, à défaut, noms connus relevés dans les layouts publics.
const browse = () => modal('Panneaux — ' + TARGETS[S.tab].label, close => {
  const t = tab(), dump = S.dumps[S.tab], src = dump ? dump.files : Object.fromEntries(Object.entries(KNOWN[S.tab] || {}).map(([f, a]) => [f, a.map(n => ({ n }))]));
  const fsel = h('select', {}, Object.keys(src).map(f => h('option', { value: f }, `${f.slice(5, -6)} (${src[f].length})`))), q = h('input', { placeholder: 'Filtrer par nom…' }), list = h('div', { cls: 'plist' });
  let added = 0;
  const has = (f, n) => t.custom.some(c => c.file === f && c.pane === n) || TARGETS[S.tab].panes.some(p => p.file === f && p.pane === n);
  const add = (f, p) => { if (has(f, p.n)) return; const big = p.rw >= 8 && p.rh >= 8; t.custom.push(p.x == null ? { file: f, pane: p.n, known: true } : { file: f, pane: p.n, known: true, bx: p.x, by: p.y, x: big ? p.rx : p.rx + p.rw / 2 - 20, y: big ? p.ry : p.ry + p.rh / 2 - 20, w: big ? p.rw : 40, h: big ? p.rh : 40 }); added++; };
  const shown = () => (src[fsel.value] || []).filter(p => p.n.toLowerCase().includes(q.value.toLowerCase()));
  const fill = () => list.replaceChildren(...shown().slice(0, 400).map(p => h('div', { cls: 'lrow' + (has(fsel.value, p.n) ? ' on' : ''), style: { paddingLeft: 10 + (p.d || 0) * 12 + 'px' }, onclick: () => { add(fsel.value, p); fill(); } },
    h('span', { cls: 'grow mono' }, p.n), p.t ? h('small', { cls: 'dim' }, `${p.t} · ${p.w}×${p.h} · (${p.x}, ${p.y})`) : null, p.av === false ? h('small', { cls: 'tag' }, 'masqué') : null, has(fsel.value, p.n) ? h('small', { cls: 'tag on' }, 'ajouté') : null)));
  fsel.onchange = q.oninput = fill; fill();
  const done = () => { close(); if (added) { S.rpanel = 'layout'; commit(added + ' panneau(x) ajouté(s)'); } };
  return [h('p', { cls: dump ? 'ok' : 'warn' }, dump ? `Dump ${dump.szs} : positions et tailles réelles de votre console.` : 'Aucun dump importé pour cette page : seuls les noms sont connus. Masquer, échelle et rotation sont exacts ; un déplacement exact demande le dump.'),
    h('div', { cls: 'row' }, fsel, q), list, h('div', { cls: 'row end' }, dump ? btn('Ajouter tous les panneaux affichés', () => { shown().filter(p => p.av && p.rw >= 8).slice(0, 80).forEach(p => add(fsel.value, p)); fill(); }, '', 'Panneaux visibles avec une taille, 80 au maximum') : null, btn('Terminer', done, 'pri'))];
});
const FOLDER = { home: 'ResidentMenu', lock: 'Entrance', apps: 'Flaunch', set: 'Set', news: 'Notification', user: 'MyPage', psl: 'Psl' };
const gallery = () => modal('Galerie de layouts — ' + TARGETS[S.tab].label, close => {
  const base = 'layouts/' + FOLDER[S.tab] + '/', list = h('div', { cls: 'plist' }, h('p', { cls: 'dim' }, 'Chargement…'));
  const apply = guard(async name => {
    const u = base + encodeURIComponent(name) + '/', r = await fetch(u + 'layout.json'); if (!r.ok) throw new Error('Ce layout ne fournit pas de layout.json.');
    const j = JSON.parse(await r.text()); if (!Array.isArray(j.Files)) throw new Error('Layout invalide.');
    tab().imported = j;
    if (S.tab === 'home') { try { const c = await fetch(u + 'common.json'); if (c.ok) { const ct = await c.text(); if (Array.isArray(JSON.parse(ct).Files)) S.project.common = ct; } } catch { } }
    close(); commit('Layout « ' + name + ' »'); toast('Layout « ' + name + ' » appliqué à cette page', 'ok');
  });
  fetch('layouts/index.json').then(r => r.json()).then(ix => ({ ok: true, json: () => (ix[FOLDER[S.tab]] || []).map(e => ({ type: 'dir', name: e.name })) })).then(r => { if (!r.ok) throw new Error('GitHub a répondu ' + r.status); return r.json(); })
    .then(a => list.replaceChildren(...a.filter(x => x.type === 'dir' && !x.name.startsWith('_') && x.name !== 'Default').map(x => { const d = h('small', { cls: 'dim grow' }, ''); fetch(base + encodeURIComponent(x.name) + '/details.json').then(r => r.json()).then(j => d.textContent = j.description || '').catch(() => { }); return h('div', { cls: 'lrow' }, h('b', {}, x.name), d, btn('Appliquer', () => apply(x.name), 'sm pri')); })))
    .catch(e => list.replaceChildren(h('p', { cls: 'warn' }, 'Galerie indisponible (dossier « layouts » absent à côté de l\'exe) : ' + e.message)));
  return [h('p', { cls: 'dim' }, 'Dispositions toutes faites créées par la communauté (github.com/ThemezerNX/Layouts) : deux rangées de jeux, applets déplacés, etc.'), list,
    h('p', { cls: 'warn' }, 'L\'aperçu de l\'éditeur ne redessine pas un layout importé : le résultat se voit sur la console. Choisissez la variante (v20) si votre firmware est 20.0 ou plus.'), h('div', { cls: 'row end' }, btn('Fermer', () => close()))];
});
function layout() {
  const t = tab(), p = S.project, lay = buildLayout(S.tab, t, { name: p.name, author: p.author, id: p.id, firmware: p.firmware });
  const dump = S.dumps[S.tab];
  return [sec('Panneaux de la page', h('div', { cls: 'row wrap' }, btn('Parcourir les panneaux…', browse, 'sm pri', 'Ajouter des boutons / éléments de cette page pour les déplacer ou les masquer'), FOLDER[S.tab] ? btn('Galerie de layouts…', gallery, 'sm pri', 'Dispositions prêtes à l\'emploi (2 rangées de jeux, etc.)') : null, btn(dump ? 'Remplacer le dump…' : 'Importer un dump .szs…', importDump, 'sm')),
    h('p', { cls: dump ? 'ok' : 'dim' }, dump ? `Dump importé : ${dump.szs} — positions réelles.` : `Pour des positions exactes, importez ${TARGETS[S.tab].szs} extrait de VOTRE console (NXThemes Installer → « Extract home menu », puis dossier themes/systemData de la carte SD).`)),
  dump ? F('Fichier affiché en fil de fer', h('select', { onchange: e => { dump.main = e.target.value; emit('sel'); } }, Object.keys(dump.files).map(f => h('option', { value: f, selected: f === wireFile() }, `${f.slice(5, -6)} (${dump.files[f].length})`)))) : null,
  h('div', { cls: 'row wrap' },
    btn('Importer JSON…', guard(async () => { const f = await call('open', { filter: 'Layout JSON|*.json' }); if (!f?.length) return; const j = JSON.parse(await call('read', { path: f[0] })); if (!Array.isArray(j.Files)) throw new Error('Ce fichier n\'est pas un layout SwitchThemes (champ "Files" absent).'); t.imported = j; commit('Importer un layout'); toast('Layout « ' + (j.PatchName || '?') + ' » importé', 'ok'); }), 'sm'),
    t.imported ? btn('Retirer l\'import', () => { t.imported = null; commit('Retirer le layout importé'); }, 'sm') : null,
    btn('Exporter layout.json', guard(async () => { if (!lay) throw new Error('Aucune modification de layout à exporter.'); const f = await call('save', { name: S.tab + '_layout.json', filter: 'JSON|*.json', dir: S.settings.expDir }); if (f) { await call('write', { path: f, data: JSON.stringify(lay, null, 2) }); toast('Layout exporté', 'ok'); } }), 'sm'),
    btn('+ Panneau', guard(async () => { const v = await ask('Ajouter un panneau personnalisé', [['file', 'Fichier (ex. blyt/RdtBase.bflyt)', 'blyt/'], ['pane', 'Nom du panneau (ex. N_Game)', '']]); if (!v?.file || !v.pane) return; t.custom.push(v); S.sel = ['sys:c:' + v.file + ':' + v.pane]; commit('Ajouter un panneau'); }), 'sm', 'Nom exact tel que dans le fichier bflyt')),
  t.imported ? h('p', { cls: 'ok' }, `Layout importé : ${t.imported.PatchName || 'sans nom'} (${t.imported.Files.length} fichier(s)). Vos modifications sont fusionnées par-dessus.`) : null,
  sec('Panneaux', paneDefs(S.tab, t, S.project.firmware).map(d => h('div', { cls: 'lrow' + (S.sel.includes('sys:' + d.key) ? ' on' : ''), onclick: () => { S.sel = ['sys:' + d.key]; S.rpanel = 'props'; emit('sel'); } }, h('span', { cls: 'grow mono' }, d.pane), paneChanged(t.sys[d.key]) ? h('small', { cls: 'tag on' }, 'modifié') : null, h('small', { cls: 'dim' }, d.file.slice(5, -6)))),
    paneDefs(S.tab, t, S.project.firmware).length ? null : h('p', { cls: 'dim' }, 'Aucun panneau prédéfini : importez un layout ou ajoutez un panneau par son nom.')),
  sec('layout.json généré', h('pre', { cls: 'json' }, lay ? JSON.stringify(lay, null, 1) : '— aucun patch —'))];
}
const history = () => [h('p', { cls: 'dim' }, 'Cliquez pour revenir à une étape.'), S.hist.map((x, i) => h('div', { cls: 'lrow' + (i === S.hi ? ' on' : '') + (i > S.hi ? ' dimrow' : ''), onclick: () => goto(i) }, h('span', { cls: 'grow' }, x.label), h('small', { cls: 'dim' }, new Date(x.t).toLocaleTimeString('fr-FR')))).reverse()];

const TABS = { props: ['Propriétés', props], layers: ['Calques', layers], icons: ['Icônes', icons], layout: ['Layout', layout], hist: ['Historique', history] };
export function renderRP(root) {
  if (!root.isConnected || !S.project) return;
  const sc = root.querySelector('.rbody')?.scrollTop || 0; queueMicrotask(() => { const b = root.querySelector('.rbody'); if (b) b.scrollTop = sc; });
  root.replaceChildren(h('div', { cls: 'rtabs' }, Object.entries(TABS).map(([k, [l]]) => h('button', { cls: k === S.rpanel ? 'on' : '', onclick: () => { S.rpanel = k; renderRP(root); } }, l))), h('div', { cls: 'rbody' }, TABS[S.rpanel][1]()));
}
