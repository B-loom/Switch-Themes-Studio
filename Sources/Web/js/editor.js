// Scène 1280x720 : aperçu du menu, sélection, déplacement, redimensionnement, mode test.
import { S, tab, commit, emit, uid } from './state.js';
import { h, toast } from './ui.js';
import { TARGETS, SYS_DEF, paneDefs, iconsFor } from './core/targets.js';
import { libUrl, kind, loadMedia, natural, pickMedia } from './media.js';

let stage, view, box, scale = 1, raf = 0, guides = [];
const mediaEls = new Map();
const COLORS = ['#e60012', '#0ab9e6', '#1edc00', '#ff9f1c', '#b04bff', '#ff4f9a', '#00c2a8', '#f5d000', '#5a6cff', '#ff6b35', '#3ddc97', '#9aa0a6'];
const svg = (c, d) => `<svg viewBox="0 0 40 40" width="46" height="46" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const GLYPH = {
  nso: svg('#e60012', '<rect x="8" y="8" width="24" height="24" rx="7"/><circle cx="15" cy="16" r="2"/><circle cx="25" cy="24" r="2"/>'),
  news: svg('#e8334a', '<rect x="6" y="8" width="28" height="22" rx="3"/><path d="M11 15h18M11 22h18"/>'),
  shop: svg('#f5a200', '<path d="M9 15h22l-2 18H11z"/><path d="M15 15v-3a5 5 0 0110 0v3"/>'),
  album: svg('#2a6fd6', '<rect x="6" y="9" width="28" height="22" rx="2"/><path d="M10 28l7-9 5 5 4-3 5 7"/>'),
  card: svg('#e60012', '<rect x="11" y="6" width="18" height="28" rx="3"/><path d="M15 12h10"/>'),
  share: svg('#19a05a', '<path d="M8 16h22l-5-5M32 25H10l5 5"/>'),
  controller: svg('#777', '<rect x="14" y="4" width="12" height="32" rx="6" transform="rotate(45 20 20)"/><circle cx="16" cy="16" r="1.5"/><path d="M23 23l2 2"/>'),
  settings: svg('#777', '<circle cx="20" cy="20" r="6"/><circle cx="20" cy="20" r="12.5" stroke-width="5" stroke-dasharray="4.2 5.6"/>'),
  power: svg('#777', '<path d="M20 7v12"/><path d="M12.5 12a11 11 0 1015 0"/>'),
};
export const BASE = { light: '#ebebeb', dark: '#2d2d2d' };
const GOTO = { news: 'news', settings: 'set' };

export const getSys = (t, k) => t.sys[k] || SYS_DEF;
// Origine réelle d'un panneau : fournie par le dump importé (exacte) si disponible.
export function originOf(def) {
  const p = S.dumps[S.tab]?.files[def.file]?.find(x => x.n === def.pane);
  if (p) return { bx: p.x, by: p.y, bok: true };
  return def.bx != null ? { bx: def.bx, by: def.by, bok: !def.approx } : {};
}
export const editSys = (t, k) => t.sys[k] ??= { ...SYS_DEF, ...originOf(paneDefs(S.tab, t, S.project.firmware).find(d => d.key === k) || {}) };
// Éléments manipulables : calques (cuits dans l'image de fond) puis panneaux système (patchs de layout).
export function elements() {
  const t = tab();
  return [...t.layers.map(o => ({ id: o.id, kind: 'layer', o, name: o.name })),
    ...paneDefs(S.tab, t, S.project.firmware).map(def => ({ id: 'sys:' + def.key, kind: 'sys', def, name: def.label }))];
}
export const selEls = () => elements().filter(e => S.sel.includes(e.id));
export const isLocked = e => e.kind === 'layer' ? e.o.lock : getSys(tab(), e.def.key).lock;
export function rectOf(e) {
  if (e.kind === 'layer') return e.o;
  const d = e.def, s = getSys(tab(), d.key), w = (d.w || 0) * s.sx, hh = (d.h || 0) * s.sy;
  return { x: (d.x || 0) + s.dx + ((d.w || 0) - w) * (d.ax ?? 0.5), y: (d.y || 0) + s.dy + ((d.h || 0) - hh) / 2, w, h: hh, rot: s.rot };
}
const MAIN = { home: 'blyt/RdtBase.bflyt', lock: 'blyt/EntMain.bflyt' };
export function wireFile() { // fichier de layout affiché en fil de fer (dump importé)
  const d = S.dumps[S.tab]; if (!d) return null;
  if (!d.files[d.main]) d.main = d.files[MAIN[S.tab]] ? MAIN[S.tab] : Object.keys(d.files).sort((a, b) => d.files[b].length - d.files[a].length)[0];
  return d.main;
}
const hasPane = (t, f, n) => t.custom.some(c => c.file === f && c.pane === n) || paneDefs(S.tab, t, S.project.firmware).some(p => p.file === f && p.pane === n && !p.nopv);
export function addDumpPane(f, p) {
  const t = tab(); if (hasPane(t, f, p.n)) return;
  const big = p.rw >= 8 && p.rh >= 8;
  t.custom.push({ file: f, pane: p.n, known: true, bx: p.x, by: p.y, x: big ? p.rx : p.rx + p.rw / 2 - 20, y: big ? p.ry : p.ry + p.rh / 2 - 20, w: big ? p.rw : 40, h: big ? p.rh : 40 });
  S.sel = ['sys:c:' + f + ':' + p.n]; commit('Ajouter ' + p.n);
}
export function moveTo(e, x, y) { // x ou y peut être null
  const r = rectOf(e);
  if (e.kind === 'layer') { if (x != null) e.o.x = Math.round(x); if (y != null) e.o.y = Math.round(y); }
  else { const s = editSys(tab(), e.def.key); if (x != null) s.dx = Math.round(s.dx + x - r.x); if (y != null) s.dy = Math.round(s.dy + y - r.y); }
}

// ---- Opérations ----
export function addLayer(o) {
  const l = { id: uid(), name: 'Calque', type: 'rect', x: 440, y: 260, w: 400, h: 200, rot: 0, op: 1, vis: true, lock: false, color: '#e60012', text: '', size: 48, src: '', crop: [0, 0, 0, 0], ...o };
  tab().layers.push(l); S.sel = [l.id]; commit('Ajouter ' + l.name);
}
export async function addImage(name) {
  name ??= await pickMedia(); if (!name) return;
  const n = natural(await loadMedia(name)), s = Math.min(1, 1280 / n.w, 720 / n.h), w = Math.round(n.w * s), hh = Math.round(n.h * s);
  addLayer({ type: 'image', name, src: name, w, h: hh, x: Math.round((1280 - w) / 2), y: Math.round((720 - hh) / 2) });
  if (/\.(gif|mp4)$/i.test(name)) toast('Animation visible ici seulement : la Switch n\'affiche qu\'une image fixe en fond. C\'est une limite de la console, pas de l\'export.', 'err');
}
export function delSel() {
  const t = tab(), es = selEls(); if (!es.length) return;
  for (const e of es) if (e.kind === 'layer') t.layers = t.layers.filter(l => l !== e.o); else editSys(t, e.def.key).vis = false;
  S.sel = S.sel.filter(id => id.startsWith('sys:')); commit('Supprimer / masquer');
}
export function dupSel() {
  const t = tab(), ids = [];
  for (const e of selEls()) if (e.kind === 'layer') { const c = { ...structuredClone(e.o), id: uid(), name: e.o.name + ' (copie)', x: e.o.x + 20, y: e.o.y + 20 }; t.layers.push(c); ids.push(c.id); }
  if (ids.length) { S.sel = ids; commit('Dupliquer'); }
}
export function nudge(dx, dy) { const es = selEls().filter(e => !isLocked(e)); if (!es.length) return; for (const e of es) { const r = rectOf(e); moveTo(e, r.x + dx, r.y + dy); } commit('Déplacer'); }
export function align(m) { // l c r t m b ; relatif à l'écran (1 élément) ou à la sélection
  const es = selEls().filter(e => !isLocked(e)); if (!es.length) return;
  const rs = es.map(rectOf), B = es.length > 1 ? { x0: Math.min(...rs.map(r => r.x)), y0: Math.min(...rs.map(r => r.y)), x1: Math.max(...rs.map(r => r.x + r.w)), y1: Math.max(...rs.map(r => r.y + r.h)) } : { x0: 0, y0: 0, x1: 1280, y1: 720 };
  es.forEach((e, i) => { const r = rs[i];
    if (m === 'l') moveTo(e, B.x0, null); if (m === 'c') moveTo(e, (B.x0 + B.x1 - r.w) / 2, null); if (m === 'r') moveTo(e, B.x1 - r.w, null);
    if (m === 't') moveTo(e, null, B.y0); if (m === 'm') moveTo(e, null, (B.y0 + B.y1 - r.h) / 2); if (m === 'b') moveTo(e, null, B.y1 - r.h); });
  commit('Aligner');
}
export function distribute(ax, gap) { // espacement égal (gap=null) ou fixe en px
  const es = selEls().filter(e => !isLocked(e)), k = ax === 'x' ? 'x' : 'y', d = ax === 'x' ? 'w' : 'h';
  if (es.length < 2) return;
  es.sort((a, b) => rectOf(a)[k] - rectOf(b)[k]);
  const rs = es.map(rectOf), tot = rs.reduce((s, r) => s + r[d], 0), last = rs[rs.length - 1];
  const g = gap ?? (last[k] + last[d] - rs[0][k] - tot) / (es.length - 1);
  let p = rs[0][k];
  es.forEach((e, i) => { ax === 'x' ? moveTo(e, p, null) : moveTo(e, null, p); p += rs[i][d] + g; });
  commit('Espacer');
}
export function reorder(id, dir) { const a = tab().layers, i = a.findIndex(l => l.id === id), j = i + dir; if (i < 0 || j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; commit('Réordonner'); }
export function fitLayer(o, mode) {
  const ar = o.w / o.h || 1;
  if (mode === 'fill') { const s = Math.max(1280 / o.w, 720 / o.h); o.w = Math.round(o.w * s); o.h = Math.round(o.h * s); }
  else if (mode === 'contain') { const s = Math.min(1280 / o.w, 720 / o.h); o.w = Math.round(o.w * s); o.h = Math.round(o.h * s); }
  else if (mode === 'stretch') { o.w = 1280; o.h = 720; }
  else if (mode === 'orig' && o.src) return loadMedia(o.src).then(m => { const n = natural(m); o.w = n.w; o.h = n.h; commit('Taille d\'origine'); });
  o.x = Math.round((1280 - o.w) / 2); o.y = Math.round((720 - o.h) / 2); void ar; commit('Ajuster');
}

// ---- Rendu ----
function layerNode(l) {
  const st = { left: l.x + 'px', top: l.y + 'px', width: l.w + 'px', height: l.h + 'px', transform: `rotate(${l.rot}deg)`, opacity: l.op };
  let inner = null;
  if (l.type === 'rect') st.background = l.color;
  else if (l.type === 'text') inner = h('div', { style: { color: l.color, font: `${l.size}px/1.2 "Segoe UI",sans-serif`, whiteSpace: 'pre' } }, l.text);
  else {
    let c = mediaEls.get(l.id);
    if (!c || c.src !== l.src) { const el = kind(l.src) === 'video' ? h('video', { src: libUrl(l.src), muted: true, loop: true, autoplay: true }) : h('img', { src: libUrl(l.src), draggable: 'false' }); mediaEls.set(l.id, c = { src: l.src, el }); }
    const k = l.crop, fw = 1 - k[0] - k[2], fh = 1 - k[1] - k[3];
    Object.assign(c.el.style, { position: 'absolute', width: 100 / fw + '%', height: 100 / fh + '%', left: -k[0] / fw * 100 + '%', top: -k[1] / fh * 100 + '%' });
    inner = c.el; st.overflow = 'hidden';
  }
  return h('div', { cls: 'el', style: st, onpointerdown: e => down(e, l.id) }, inner);
}
const DRAW = {
  acc: (d, t, o, i) => h('div', { cls: 'm-acc', style: { background: COLORS[i * 3 + 1] } }),
  hud: () => h('div', { cls: 'm-hud', html: '<b>1:29</b><small>PM</small><svg viewBox="0 0 28 20" width="28" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M2 7a17 17 0 0124 0M6.5 11.5a11 11 0 0115 0M11 16a4.5 4.5 0 016 0"/></svg><b>91</b><small class="pc">%</small><i class="bat"></i>' }),
  games: (d, t, o) => h('div', { cls: 'm-games', style: { transform: `translateX(${-Math.max(0, S.cursor - 3) * 280}px)` } }, COLORS.map((c, i) => {
    const g = !o && t.games[i];
    return h('div', { cls: 'm-game' + (i === S.cursor ? ' cur' : ''), 'data-game': i, 'data-title': 'Jeu ' + (i + 1), style: { left: 72 + i * 280 + 'px', background: g ? `center/cover url("${libUrl(g)}")` : `linear-gradient(135deg,${c},#222)` } }, g ? null : 'Jeu ' + (i + 1));
  })),
  applets: (d, t, o) => h('div', { cls: 'm-aps' }, iconsFor('home', S.project.firmware).map(ic => {
    const src = !o && t.icons[ic.name];
    return h('div', { cls: 'm-ap', 'data-ap': ic.name, title: ic.label }, src ? h('img', { src: libUrl(src), draggable: 'false', style: { transform: `scale(${(1 - (t.iconPad[ic.name] || 0)) * (t.iconScale[ic.name] || 1)})` } }) : h('span', { html: GLYPH[ic.name] }));
  })),
  ap: (d, t, o) => { const src = !o && t.icons[d.ap]; return h('div', { cls: 'm-ap', 'data-ap': d.ap }, src ? h('img', { src: libUrl(src), draggable: 'false', style: { transform: `scale(${(1 - (t.iconPad[d.ap] || 0)) * (t.iconScale[d.ap] || 1)})` } }) : h('span', { html: GLYPH[d.ap] })); },
  lnews: () => h('div', { cls: 'd-lnews', html: '<i style="background:linear-gradient(135deg,#e60012,#f5a200 50%,#0ab9e6)"><b>Bienvenue !</b></i><i style="background:#e60012"><b>Nintendo eShop</b></i><i style="background:#fff5"></i>' }),
  lune: () => h('div', { cls: 'd-une' }, 'Ⓨ À la une'),
  wire: d => h('div', { cls: 'm-wire' }, h('span', {}, d.pane)),
  resume: (d, t, o) => h('div', { cls: 'm-resume' }, !o && t.icons.lock ? h('img', { src: libUrl(t.icons.lock), draggable: 'false' }) : '⌂'),
  lockhud: () => h('div', { cls: 'm-lockhud' }, h('b', {}, '12:34'), h('span', {}, 'mar. 10 nov.')),
};
const tiles = (n, cls) => Array.from({ length: n }, (_, i) => `<i class="${cls}" style="background:linear-gradient(135deg,${COLORS[i % 12]},#222)"></i>`).join('');
const DECO = {
  home: '<div class="d-foot"><i class="d-console"></i><span>⊕ Options</span><span>Ⓐ Démarrer</span></div>',
  lock: '<div class="d-cont">Ⓐ Continuer</div>',
  apps: `<div class="d-title">Toutes les applications</div><div class="d-grid">${tiles(18, 'd-tile')}</div><div class="d-foot"><span>Ⓑ Retour</span><span>Ⓐ Démarrer</span></div>`,
  set: `<div class="d-title">⚙ Paramètres de la console</div><div class="d-list">${['Assistance', 'Luminosité', 'Mode avion', 'Verrouillage', 'Internet', 'Gestion des données', 'Utilisateurs', 'Thèmes', 'Console'].map((x, i) => `<div class="${i === 7 ? 'on' : ''}">${x}</div>`).join('')}</div><div class="d-pane"><p>Thème</p><div>Blanc</div><div>Noir</div></div><div class="d-foot"><span>Ⓑ Retour</span><span>Ⓐ OK</span></div>`,
  news: `<div class="d-title">✉ Actualités</div><div class="d-news">${tiles(3, 'd-card')}</div><div class="d-foot"><span>Ⓑ Retour</span><span>Ⓐ OK</span></div>`,
  user: `<div class="d-title">Page de l'utilisateur</div><div class="d-user"><i></i><b>Joueur</b></div><div class="d-list">${['Profil', 'Amis', 'Suggestions d\'amis', 'Ajouter un ami', 'Paramètres'].map((x, i) => `<div class="${i ? '' : 'on'}">${x}</div>`).join('')}</div><div class="d-foot"><span>Ⓑ Retour</span><span>Ⓐ OK</span></div>`,
  psl: `<div class="d-title c">Qui joue ?</div><div class="d-psl">${tiles(3, 'd-av')}</div><div class="d-foot"><span>Ⓑ Retour</span><span>Ⓐ OK</span></div>`,
};
function sysNode(def, t, orig, idx) {
  const s = orig ? SYS_DEF : getSys(t, def.key);
  if ((!s.vis || def.custom) && S.mode === 'test' || !s.vis && orig) return null;
  const w = def.w * s.sx, hh = def.h * s.sy;
  const n = h('div', { cls: 'el sys' + (s.vis ? '' : ' ghost'), 'data-key': def.key, style: { left: def.x + s.dx + (def.w - w) * (def.ax ?? 0.5) + 'px', top: def.y + s.dy + (def.h - hh) / 2 + 'px', width: w + 'px', height: hh + 'px', transform: `rotate(${s.rot}deg)` }, onpointerdown: e => down(e, 'sys:' + def.key) },
    h('div', { style: { width: def.w + 'px', height: def.h + 'px', transform: `scale(${s.sx},${s.sy})`, transformOrigin: '0 0', filter: s.color && !orig ? `drop-shadow(0 0 0 #${s.color.replace('#', '').slice(0, 6)})` : '' } }, DRAW[def.draw](def, t, orig, idx)));
  return n;
}
export function paint() { cancelAnimationFrame(raf); raf = requestAnimationFrame(doPaint); }
function doPaint() {
  if (!stage?.isConnected || !S.project) return;
  const t = tab(), T = TARGETS[S.tab], orig = S.compare;
  scale = S.zoom || Math.max(0.2, Math.min((view.clientWidth - 32) / 1280, (view.clientHeight - 32) / 720));
  box.style.width = 1280 * scale + 'px'; box.style.height = 720 * scale + 'px'; stage.style.transform = `scale(${scale})`;
  stage.className = 'stage ' + (S.project.base === 'dark' ? 'dark' : 'light');
  stage.style.background = orig || !(t.useBg || t.layers.some(l => l.vis)) ? (BASE[S.project.base] || BASE.light) : t.bg;
  const kids = [];
  if (!orig) for (const l of t.layers) if (l.vis) kids.push(layerNode(l));
  const wf = S.wire !== false && !orig && S.mode === 'edit' ? wireFile() : null;
  if (!wf || S.tab === 'home') kids.push(h('div', { cls: 'deco', html: DECO[S.tab] || '' }));
  if (wf) kids.push(h('div', { cls: 'wf' }, S.dumps[S.tab].files[wf].filter(p => p.av && p.d > 0 && p.rw >= 8 && p.rh >= 8 && !(p.rw >= 1270 && p.rh >= 710) && !hasPane(t, wf, p.n)).map(p =>
    h('div', { cls: 'wfb', title: p.n + ' — double-clic pour le modifier', style: { left: p.rx + 'px', top: p.ry + 'px', width: p.rw + 'px', height: p.rh + 'px' }, ondblclick: () => addDumpPane(wf, p) }, h('span', {}, p.n)))));
  paneDefs(S.tab, t, S.project.firmware).filter(d => !d.nopv && !(orig && d.custom)).forEach((d, i) => kids.push(sysNode(d, t, orig, i)));
  if (S.mode === 'edit' && !orig) {
    if (S.settings.grid) kids.push(h('div', { cls: 'gridov', style: { backgroundSize: `${S.settings.gridSize}px ${S.settings.gridSize}px` } }));
    for (const e of selEls()) { if (e.kind === 'sys' && e.def.nopv) continue; const r = rectOf(e); kids.push(h('div', { cls: 'selbox' + (isLocked(e) ? ' locked' : ''), style: { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', transform: `rotate(${r.rot}deg)` } }, S.sel.length === 1 && !isLocked(e) ? h('i', { cls: 'hd', style: { transform: `scale(${1 / scale})` }, onpointerdown: ev => resize(ev, e) }) : null)); }
    for (const g of guides) kids.push(h('div', { cls: 'guide', style: g.v != null ? { left: g.v + 'px', top: 0, width: '1px', height: '720px' } : { top: g.h + 'px', left: 0, height: '1px', width: '1280px' } }));
  }
  if (orig) kids.push(h('div', { cls: 'badge' }, 'Thème d\'origine'));
  if (S.mode === 'test') kids.push(h('div', { cls: 'badge' }, 'Mode test — ←/→ naviguer, clic sur un bouton, Échap quitter'));
  stage.replaceChildren(...kids.filter(Boolean));
  stage.querySelectorAll('video').forEach(v => v.paused && v.play().catch(() => { }));
  const z = document.getElementById('zoomlbl'); if (z) z.textContent = Math.round(scale * 100) + '%';
}

// ---- Interaction ----
function snap(r, dx, dy) {
  guides = []; const st = S.settings; let x = r.x + dx, y = r.y + dy;
  if (st.grid && st.snap) { x = Math.round(x / st.gridSize) * st.gridSize; y = Math.round(y / st.gridSize) * st.gridSize; }
  else if (st.snap) {
    for (const [ref, off] of [[0, 0], [640, r.w / 2], [1280, r.w]]) if (Math.abs(x + off - ref) < 7) { x = ref - off; guides.push({ v: ref }); break; }
    for (const [ref, off] of [[0, 0], [360, r.h / 2], [720, r.h]]) if (Math.abs(y + off - ref) < 7) { y = ref - off; guides.push({ h: ref }); break; }
  }
  return [x - r.x, y - r.y];
}
function drag(e, onmove, label) {
  const x0 = e.clientX, y0 = e.clientY; let moved = false;
  const mv = ev => { const dx = (ev.clientX - x0) / scale, dy = (ev.clientY - y0) / scale; if (!moved && Math.hypot(dx, dy) < 3) return; moved = true; onmove(dx, dy, ev); doPaint(); };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); guides = []; if (moved) commit(label); else paint(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}
function down(e, id) {
  if (S.mode === 'test' || S.compare) return;
  e.stopPropagation();
  if (e.shiftKey) S.sel = S.sel.includes(id) ? S.sel.filter(x => x !== id) : [...S.sel, id]; else if (!S.sel.includes(id)) S.sel = [id];
  emit('sel');
  const items = selEls().filter(x => !isLocked(x)).map(x => ({ x, r: { ...rectOf(x) } })); if (!items.length) return;
  drag(e, (dx, dy) => { [dx, dy] = snap(items[0].r, dx, dy); for (const it of items) moveTo(it.x, it.r.x + dx, it.r.y + dy); }, 'Déplacer');
}
function resize(e, el) {
  e.stopPropagation(); const r = { ...rectOf(el) }, s0 = el.kind === 'sys' ? { ...getSys(tab(), el.def.key) } : null;
  drag(e, (dx, dy, ev) => {
    if (el.kind === 'layer') { let w = Math.max(8, r.w + dx), hh = Math.max(8, r.h + dy); if (ev.shiftKey || el.o.type === 'image' && !ev.altKey) hh = w * r.h / r.w; el.o.w = Math.round(w); el.o.h = Math.round(hh); }
    else { const s = editSys(tab(), el.def.key); s.sx = Math.max(0.05, +(s0.sx + 2 * dx / el.def.w).toFixed(3)); s.sy = ev.shiftKey ? Math.max(0.05, +(s0.sy + 2 * dy / el.def.h).toFixed(3)) : +(s.sx * s0.sy / s0.sx).toFixed(3); }
  }, 'Redimensionner');
}
function testClick(e) {
  const ap = e.target.closest('[data-ap]'), g = e.target.closest('[data-game]'), k = e.target.closest('[data-key]')?.dataset.key;
  if (g) S.cursor = +g.dataset.game; else if (ap && GOTO[ap.dataset.ap]) S.tab = GOTO[ap.dataset.ap]; else if (k?.startsWith('acc')) S.tab = 'user'; else if (k === 'resume') S.tab = 'home'; else return;
  emit('change');
}
export function testKey(k) {
  if (k === 'ArrowRight') S.cursor = Math.min(11, S.cursor + 1); else if (k === 'ArrowLeft') S.cursor = Math.max(0, S.cursor - 1);
  else if (k === 'ArrowDown' && S.tab === 'home') S.tab = 'apps';
  else if (k === 'Escape' || k === 'b') { if (S.tab !== 'home') S.tab = 'home'; else S.mode = 'edit'; } else return;
  emit('change');
}
export function mountStage() {
  stage = h('div', { cls: 'stage', onclick: e => S.mode === 'test' && testClick(e) });
  box = h('div', { cls: 'stagebox' }, stage);
  view = h('div', { cls: 'view', onpointerdown: e => { if ((e.target === view || e.target === stage || e.target.classList.contains('deco')) && S.mode === 'edit' && S.sel.length) { S.sel = []; emit('sel'); } } }, box);
  new ResizeObserver(paint).observe(view);
  return view;
}
export const fullscreen = () => document.fullscreenElement ? document.exitFullscreen() : view.requestFullscreen();
export { GLYPH, DECO, COLORS };
