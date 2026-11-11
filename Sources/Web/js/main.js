// Coquille de l'application : barre latérale, barre supérieure, page Éditeur, raccourcis, autosave.
import { S, on, emit, tab, commit, undo, redo, save, loadSettings, saveSettings, autosave, newProject, setProject, openPath } from './state.js';
import { h, btn, toast, guard } from './ui.js';
import { call, join, writeBytes } from './host.js';
import { TARGETS } from './core/targets.js';
import { validateNxtheme } from './core/nxtheme.js';
import { PAGES, go, actNew, actOpen } from './pages.js';
import { mountStage, paint, addLayer, addImage, delSel, dupSel, nudge, testKey, fullscreen, editSys } from './editor.js';
import { renderRP } from './panels.js';
import { refreshLib, buildPart, renderBg } from './media.js';
// Miniature 320x180 enregistrée dans le projet (affichée dans Accueil / Mes projets).
S.beforeSave = async p => { try { const st = p.tabs.home, c = await renderBg({ ...st, bg: st.useBg || st.layers.some(l => l.vis) ? st.bg : p.base === 'dark' ? '#2d2d2d' : '#ebebeb' }), s = document.createElement('canvas'); s.width = 320; s.height = 180; s.getContext('2d').drawImage(c, 0, 0, 320, 180); p.thumb = s.toDataURL('image/jpeg', 0.7); } catch { } };

const NAV = [['home', '🏠', 'Accueil'], ['projects', '📁', 'Mes projets'], ['editor', '🎨', 'Éditeur'], ['library', '🖼', 'Bibliothèque'], ['exports', '📦', 'Exportations'], ['settings', '⚙', 'Paramètres'], ['about', 'ℹ', 'À propos']];
const side = h('nav', { cls: 'side' }), top = h('header', { cls: 'top' }), content = h('main', { cls: 'content' });
const view = mountStage(), rp = h('aside', { cls: 'rp' }), edbar = h('div', { cls: 'edbar' });
document.getElementById('app').append(side, h('div', { cls: 'main' }, top, content), h('div', { id: 'toasts' }));

function drawSide() { side.replaceChildren(h('div', { cls: 'logo' }, h('b', {}, 'STS'), h('span', {}, 'Switch Theme Studio')), ...NAV.map(([k, i, l]) => h('button', { cls: k === S.page ? 'on' : '', onclick: () => go(k) }, h('i', {}, i), l))); }
function drawTop() {
  const p = S.project;
  top.replaceChildren(p ? h('input', { cls: 'pname', value: p.name, title: 'Nom du projet', onchange: e => { p.name = e.target.value.trim() || p.name; commit('Renommer le projet'); } }) : h('span', { cls: 'dim' }, 'Aucun projet ouvert'),
    p ? h('small', { cls: S.dirty ? 'warn' : 'ok' }, S.dirty ? '● non enregistré' : '✔ enregistré') : null, h('span', { cls: 'grow' }),
    ...(p ? [btn('💾 Enregistrer', guard(async () => { if (await save(false)) toast('Projet enregistré', 'ok'); }), '', 'Ctrl+S'), btn('Enregistrer sous…', guard(() => save(true))),
      h('button', { cls: 'btn', disabled: S.hi <= 0, onclick: undo, title: 'Ctrl+Z' }, '↶ Annuler'), h('button', { cls: 'btn', disabled: S.hi >= S.hist.length - 1, onclick: redo, title: 'Ctrl+Y' }, '↷ Rétablir'), btn('📦 Exporter', () => go('exports'), 'pri')] : [btn('＋ Nouveau projet', actNew, 'pri')]));
}
function drawEdbar() {
  const T = TARGETS[S.tab], tg = (label, onv, fn, title) => h('button', { cls: 'btn sm' + (onv ? ' on' : ''), onclick: fn, title }, label), st = S.settings;
  const setZ = z => { S.zoom = z; paint(); };
  edbar.replaceChildren(h('div', { cls: 'tabs' }, Object.entries(TARGETS).map(([k, t]) => h('button', { cls: k === S.tab ? 'on' : '', onclick: () => { S.tab = k; S.sel = []; emit('change'); } }, t.label))),
    T.jsonOnly ? '' : h('div', { cls: 'tools' }, btn('＋ Image', guard(() => addImage()), 'sm'), btn('＋ Rectangle', () => addLayer({ name: 'Rectangle' }), 'sm'), btn('＋ Texte', () => addLayer({ type: 'text', name: 'Texte', text: 'Texte', color: '#ffffff', w: 300, h: 60 }), 'sm'), h('i', { cls: 'sep' }),
      tg('▦ Grille', st.grid, () => { st.grid = !st.grid; saveSettings(); emit('change'); }), tg('🧲 Aimant', st.snap, () => { st.snap = !st.snap; saveSettings(); emit('change'); }), h('i', { cls: 'sep' }),
      btn('−', () => setZ(Math.max(0.2, (S.zoom || 1) - 0.1)), 'sm', 'Dézoomer'), h('span', { id: 'zoomlbl', cls: 'mono' }, ''), btn('＋', () => setZ(Math.min(3, (S.zoom || 0.9) + 0.1)), 'sm', 'Zoomer'), btn('Ajuster', () => setZ(0), 'sm'), btn('⛶ Plein écran', fullscreen, 'sm'), h('i', { cls: 'sep' }),
      S.dumps[S.tab] ? tg('▢ Fil de fer réel', S.wire !== false, () => { S.wire = S.wire === false; emit('change'); }, 'Affiche les vrais panneaux du dump ; double-clic sur un cadre pour le modifier') : '', tg('◐ Comparer à l\'original', S.compare, () => { S.compare = !S.compare; emit('change'); }), tg('▶ Tester', S.mode === 'test', () => { S.mode = S.mode === 'test' ? 'edit' : 'test'; S.sel = []; S.compare = false; emit('change'); }, 'Aperçu interactif')));
}
function commonEditor() {
  const p = S.project, msg = h('p', { cls: 'dim' }, 'Layout appliqué à common.szs (éléments partagés entre les menus). Il est inclus dans home.nxtheme sous le nom common.json. Laissez vide pour ne rien modifier.');
  const ta = h('textarea', { cls: 'jsonedit', spellcheck: 'false', placeholder: '{ "PatchName": "…", "Files": [ { "FileName": "blyt/….bflyt", "Patches": [ { "PaneName": "…" } ] } ] }' }, p.common);
  const apply = guard(() => { const v = ta.value.trim(); if (v) { const j = JSON.parse(v); if (!Array.isArray(j.Files)) throw new Error('Champ "Files" manquant : ce n\'est pas un layout valide.'); } p.common = v; commit('Modifier common.json'); toast(v ? 'common.json valide et appliqué' : 'common.json retiré', 'ok'); });
  return h('div', { cls: 'view pad' }, h('h3', {}, 'Interfaces communes — common.json'), msg, ta, h('div', { cls: 'row' }, btn('Valider et appliquer', apply, 'pri'), btn('Importer un fichier…', guard(async () => { const f = await call('open', { filter: 'Layout JSON|*.json' }); if (f?.length) { ta.value = await call('read', { path: f[0] }); apply(); } }))),
    h('p', { cls: 'warn' }, 'Aucun aperçu visuel pour cette partie : les noms de fichiers et de panneaux doivent provenir d\'un layout existant ou d\'un dump de votre console.'));
}
function editorPage() {
  if (!S.project) return h('div', { cls: 'page' }, h('h2', {}, 'Éditeur'), h('p', { cls: 'dim' }, 'Aucun projet ouvert.'), h('div', { cls: 'row' }, btn('＋ Nouveau projet', actNew, 'pri'), btn('Ouvrir…', actOpen)));
  drawEdbar();
  const el = h('div', { cls: 'ed' }, edbar, h('div', { cls: 'edbody' }, TARGETS[S.tab].jsonOnly ? commonEditor() : view, rp));
  queueMicrotask(() => { paint(); renderRP(rp); });
  return el;
}
function render() { drawSide(); drawTop(); content.replaceChildren(S.page === 'editor' ? editorPage() : PAGES[S.page]()); document.documentElement.dataset.theme = S.settings.theme; }
on('nav', render); on('project', render); on('settings', () => { document.documentElement.dataset.theme = S.settings.theme; });
on('change', () => { drawTop(); if (S.page === 'editor') { if (!view.isConnected !== !!TARGETS[S.tab].jsonOnly) return render(); drawEdbar(); paint(); renderRP(rp); } });
on('sel', () => { paint(); renderRP(rp); });
on('meta', () => { S.dirty = true; commit('Modifier les informations du thème'); });

addEventListener('keydown', e => {
  const k = e.key, field = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (e.ctrlKey && k.toLowerCase() === 's') { e.preventDefault(); if (S.project) guard(async () => { if (await save(e.shiftKey)) toast('Projet enregistré', 'ok'); })(); return; }
  if (field || !S.project || document.querySelector('.ov')) return;
  if (e.ctrlKey && k.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (e.ctrlKey && k.toLowerCase() === 'y') { e.preventDefault(); return redo(); }
  if (S.page !== 'editor') return;
  if (S.mode === 'test') { e.preventDefault(); return testKey(k); }
  const n = e.shiftKey ? 10 : 1;
  if (k === 'Delete') delSel(); else if (e.ctrlKey && k.toLowerCase() === 'd') { e.preventDefault(); dupSel(); }
  else if (k === 'ArrowLeft') nudge(-n, 0); else if (k === 'ArrowRight') nudge(n, 0); else if (k === 'ArrowUp') nudge(0, -n); else if (k === 'ArrowDown') nudge(0, n);
  else if (k === 'Escape') { S.sel = []; emit('sel'); } else return;
  if (k.startsWith('Arrow')) e.preventDefault();
});

// Test de bout en bout lancé par « SwitchThemeStudio.exe --smoke » : projet -> calques -> export -> relecture -> sauvegarde -> rechargement.
async function smoke() {
  const R = { steps: [] }, ok = s => R.steps.push(s);
  try {
    setProject(newProject('Test auto'), null, true); S.project.author = 'smoke'; go('editor'); ok('projet créé');
    addLayer({ name: 'Bandeau', x: 0, y: 0, w: 1280, h: 720, color: '#16324f' }); addLayer({ type: 'text', name: 'Titre', text: 'Switch Theme Studio', color: '#ffffff', x: 60, y: 600, w: 600, h: 70 });
    const s = editSys(tab(), 'games'); s.dy = -30; s.sx = s.sy = 0.9; editSys(tab(), 'hud').vis = false; commit('patchs'); ok('calques et patchs ajoutés');
    undo(); redo(); if (tab().layers.length !== 2 || tab().sys.games.dy !== -30) throw new Error('annuler/rétablir incohérent'); ok('annuler/rétablir');
    const bytes = await buildPart('home', S.project), v = validateNxtheme(bytes, 20); R.validation = v; R.size = bytes.length;
    if (v.some(x => x.lvl === 'err')) throw new Error('validation : ' + JSON.stringify(v)); ok('export home validé');
    await writeBytes(join(S.info.data, 'smoke', 'home.nxtheme'), bytes); ok('nxtheme écrit');
    const pth = join(S.info.data, 'smoke', 'test.stsproj'); await call('write', { path: pth, data: JSON.stringify(S.project) }); await openPath(pth);
    if (S.project.tabs.home.layers.length !== 2) throw new Error('rechargement incohérent'); ok('projet enregistré et rechargé');
    S.tab = 'set'; tab().custom.push({ file: 'blyt/BgNav_Root.bflyt', pane: 'P_NavBg', known: true }); editSys(tab(), 'c:blyt/BgNav_Root.bflyt:P_NavBg').vis = false; commit('masquer un panneau');
    const b2 = await buildPart('set', S.project); if (validateNxtheme(b2, 20).some(x => x.lvl === 'err')) throw new Error('export set invalide'); ok('page Paramètres : panneau masqué exporté');
    S.tab = 'home'; tab().layers.forEach(l => l.vis = false); emit('change'); go('home');
    S.settings.recent = S.settings.recent.filter(p => !p.includes('\\smoke\\')); await saveSettings(); await new Promise(r => setTimeout(r, 800)); R.ok = true;
  } catch (e) { R.ok = false; R.error = String(e.stack || e); }
  call('smokeDone', { text: JSON.stringify(R, null, 1) });
}

guard(async () => {
  await loadSettings(); await refreshLib(); S.zoom = S.settings.zoom; render();
  let last = 0; setInterval(() => { if (Date.now() - last >= S.settings.autosaveSec * 1000) { last = Date.now(); autosave().catch(() => { }); } }, 5000);
  if (location.search.includes('smoke')) smoke();
})();
