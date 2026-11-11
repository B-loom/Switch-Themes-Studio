// Page de création (inspirée de la page « Créer » de Themezer, habillage galaxie) : nom, menu, disposition, arrière-plan, icônes, téléchargement.
import { h, btn, toast, guard, confirmBox } from './ui.js';
import { call, join, writeBytes, isApp, zip, download } from './host.js';
import { TARGETS, PARTS, FIRMWARES, iconsFor } from './core/targets.js';
import { buildNxtheme, validateNxtheme, parseNxtheme } from './core/nxtheme.js';
import { GLYPH, DECO, COLORS } from './editor.js';

const ICO = { home: '🏠', lock: '🔒', apps: '▦', set: '⚙', news: '✉', user: '👤', psl: '👥' };
const FOLDER = { home: 'ResidentMenu', lock: 'Entrance', apps: 'Flaunch', set: 'Set', news: 'Notification', user: 'MyPage', psl: 'Psl' };
const RAW = 'layouts/'; // dispositions Themezer embarquées (hors ligne)
const uid = () => Math.random().toString(36).slice(2, 8);
const newItem = (target = 'home') => ({ id: uid(), target, layoutName: '', layoutJson: '', commonJson: '', bg: '', bgW: 0, bgH: 0, zoom: 1, px: 0.5, py: 0.5, dim: 0, icons: {} });
let info = null;
const okOv = new Set(); // calques d'aperçu déjà chargés (évite le clignotement de la maquette)
const st = load() || { name: '', author: '', firmware: '20', items: [newItem()] };
const root = document.getElementById('create'), galleries = {};

function load() { try { const s = JSON.parse(localStorage.getItem('sts-create')); return s?.items?.length ? s : null; } catch { return null; } }
function persist() { try { localStorage.setItem('sts-create', JSON.stringify(st)); } catch { /* quota dépassé : on continue sans sauvegarde */ } }
const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Image illisible')); i.src = src; });
const mk = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return [c, c.getContext('2d')]; };
const bytesOf = (c, type, q) => new Promise((r, j) => c.toBlob(async b => b ? r(new Uint8Array(await b.arrayBuffer())) : j(new Error('Encodage impossible')), type, q));
const pick = (accept, multiple) => new Promise(res => { const i = h('input', { type: 'file', accept, multiple, onchange: () => res([...i.files]) }); i.click(); });
const readUrl = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Lecture impossible')); r.readAsDataURL(f); });
const bytesUrl = (b, mime) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return `data:${mime};base64,` + btoa(s); };

// Arrière-plan : l'image est réduite à 2560 px max pour rester légère, puis recadrée « couvrir » avec zoom et position.
async function setBg(it, src) {
  const i = await img(src), k = Math.min(1, 2560 / i.naturalWidth), [c, ctx] = mk(Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k));
  ctx.drawImage(i, 0, 0, c.width, c.height);
  Object.assign(it, { bg: c.toDataURL('image/jpeg', 0.92), bgW: c.width, bgH: c.height, zoom: 1, px: 0.5, py: 0.5 });
}
const geo = it => { const s = Math.max(1280 / it.bgW, 720 / it.bgH) * it.zoom, w = it.bgW * s, hh = it.bgH * s; return { w, h: hh, x: (1280 - w) * it.px, y: (720 - hh) * it.py }; };
async function bgJpeg(it) { const g = geo(it), [c, ctx] = mk(1280, 720); ctx.drawImage(await img(it.bg), g.x, g.y, g.w, g.h); if (it.dim) { ctx.fillStyle = `rgba(0,0,0,${it.dim})`; ctx.fillRect(0, 0, 1280, 720); } return bytesOf(c, 'image/jpeg', 0.93); }
async function iconPng(src, w, hh) { const i = await img(src), [c, ctx] = mk(w, hh), s = Math.min(w / i.naturalWidth, hh / i.naturalHeight); ctx.drawImage(i, (w - i.naturalWidth * s) / 2, (hh - i.naturalHeight * s) / 2, i.naturalWidth * s, i.naturalHeight * s); return bytesOf(c, 'image/png'); }

async function build(it) {
  const parts = { icons: {} };
  if (it.bg) parts.image = await bgJpeg(it);
  if (it.layoutJson.trim()) { parts.layout = JSON.parse(it.layoutJson); if (!Array.isArray(parts.layout.Files)) throw new Error('Disposition invalide (champ "Files" absent).'); }
  if (it.target === 'home' && it.commonJson.trim()) parts.common = JSON.parse(it.commonJson);
  for (const ic of iconsFor(it.target, st.firmware)) if (it.icons[ic.name]) parts.icons[ic.name] = await iconPng(it.icons[ic.name], ic.w, ic.h);
  if (!parts.image && !parts.layout && !Object.keys(parts.icons).length) throw new Error(`« ${TARGETS[it.target].label} » est vide : ajoutez un arrière-plan, une disposition ou une icône.`);
  const bytes = buildNxtheme(it.target, { name: st.name.trim(), author: st.author.trim() }, parts), v = validateNxtheme(bytes, st.firmware);
  return { bytes, v };
}
const safe = () => st.name.replace(/[\\/:*?"<>|]/g, '_').trim();
const needName = () => { if (!st.name.trim()) throw new Error('Donnez un nom au thème (étape 1).'); };
const resBox = (it, r, path) => h('div', { cls: 'gx-res' }, h('b', {}, `${TARGETS[it.target].label} — ${(r.bytes.length / 1024).toFixed(0)} Ko` + (path ? ' — enregistré' : '')), r.v.map(x => h('div', { cls: x.lvl }, (x.lvl === 'err' ? '✖ ' : x.lvl === 'warn' ? '⚠ ' : '✔ ') + x.msg)), path ? h('small', { cls: 'mono' }, path) : null);

// ---- Aperçu (non interactif) ----
function preview(it) {
  const box = h('div', { cls: 'gx-prev' }), stage = h('div', { cls: 'stage dark' });
  const g = it.bg ? geo(it) : null;
  stage.style.background = g ? `url("${it.bg}") ${g.x}px ${g.y}px / ${g.w}px ${g.h}px no-repeat #000` : '#2d2d2d';
  const kids = [it.bg && it.dim ? h('div', { style: { position: 'absolute', inset: 0, background: `rgba(0,0,0,${it.dim})` } }) : '', h('div', { cls: 'deco', html: DECO[it.target] || '' })];
  if (it.target === 'home') {
    const aps = iconsFor('home', st.firmware), x0 = 640 - (aps.length * 112 - 24) / 2;
    kids.push(h('div', { cls: 'el', style: { left: '30px', top: '26px', width: '58px', height: '58px' } }, h('div', { cls: 'm-acc', style: { background: COLORS[1] } })),
      h('div', { cls: 'el', style: { left: '980px', top: '32px', width: '250px', height: '40px' } }, h('div', { cls: 'm-hud', html: '<b>20:29</b><svg viewBox="0 0 28 20" width="28" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M2 7a17 17 0 0124 0M6.5 11.5a11 11 0 0115 0M11 16a4.5 4.5 0 016 0"/></svg><b>91</b><small class="pc">%</small><i class="bat"></i>' })),
      h('div', { cls: 'el', style: { left: 0, top: '160px', width: '1280px', height: '310px', overflow: 'hidden' } }, COLORS.slice(0, 5).map((c, i) => h('div', { cls: 'm-game' + (i ? '' : ' cur'), 'data-title': 'Jeu 1', style: { left: 72 + i * 280 + 'px', background: `linear-gradient(135deg,${c},#222)` } }, 'Jeu ' + (i + 1)))),
      ...aps.map((ic, i) => h('div', { cls: 'el', style: { left: x0 + i * 112 + 'px', top: '507px' } }, h('div', { cls: 'm-ap' }, it.icons[ic.name] ? h('img', { src: it.icons[ic.name] }) : h('span', { html: GLYPH[ic.name] })))));
  }
  if (it.target === 'lock') kids.push(h('div', { cls: 'el', style: { left: '55px', top: '51px', width: '315px' } }, h('div', { cls: 'd-lnews', html: '<i style="background:linear-gradient(135deg,#e60012,#f5a200 50%,#0ab9e6)"><b>Bienvenue !</b></i><i style="background:#e60012"><b>Nintendo eShop</b></i><i style="background:#fff5"></i>' })),
    h('div', { cls: 'el', style: { left: '95px', top: '612px' } }, h('div', { cls: 'd-une' }, 'Ⓨ À la une')), h('div', { cls: 'el', style: { left: '719px', top: '106px', width: '184px', height: '168px' } }, h('div', { cls: 'm-resume' }, it.icons.lock ? h('img', { src: it.icons.lock }) : '⌂')));
  const mock = h('div', {}, kids.slice(1)), base = RAW + FOLDER[it.target] + '/', url = base + encodeURIComponent(it.layoutName || 'Default') + '/overlay.png';
  const ov = h('img', { cls: 'gx-ov', draggable: 'false', onload: () => { okOv.add(ov.src); mock.style.display = 'none'; },
    onerror: () => { if (!ov.dataset.def) { ov.dataset.def = 1; ov.src = base + 'Default/overlay.png'; } else ov.remove(); } }); // disposition sans calque -> interface d'origine ; hors ligne -> maquette
  if (okOv.has(url)) mock.style.display = 'none';
  ov.src = url; stage.append(kids[0], mock, ov); box.append(stage);
  const fit = () => stage.style.transform = `scale(${box.clientWidth / 1280})`;
  new ResizeObserver(fit).observe(box); queueMicrotask(fit);
  return box;
}

// ---- Disposition (galerie publique Themezer) ----
function layoutSelect(it) {
  const sel = h('select', { cls: 'grow' }, h('option', { value: '' }, 'Par défaut (disposition d\'origine)'), it.layoutName ? h('option', { value: it.layoutName, selected: true }, it.layoutName) : null);
  const fill = names => sel.replaceChildren(h('option', { value: '' }, 'Par défaut (disposition d\'origine)'), ...(it.layoutName && !names.includes(it.layoutName) ? [it.layoutName] : []).concat(names).map(n => h('option', { value: n, selected: n === it.layoutName }, n)));
  (galleries[it.target] ??= fetch('layouts/index.json').then(r => r.json()).then(ix => ({ ok: true, json: () => (ix[FOLDER[it.target]] || []).map(e => ({ type: 'dir', name: e.name })) })).then(r => r.ok ? r.json() : []).then(a => a.filter(x => x.type === 'dir' && !x.name.startsWith('_') && x.name !== 'Default').map(x => x.name)).catch(() => [])).then(fill);
  sel.onchange = guard(async () => {
    const n = sel.value;
    if (!n) { it.layoutName = it.layoutJson = ''; if (it.target === 'home') it.commonJson = ''; return render(); }
    const u = RAW + FOLDER[it.target] + '/' + encodeURIComponent(n) + '/', r = await fetch(u + 'layout.json'); if (!r.ok) { sel.value = it.layoutName; throw new Error('Cette disposition ne fournit pas de fichier layout.json.'); }
    const t = await r.text(); if (!Array.isArray(JSON.parse(t).Files)) throw new Error('Disposition invalide.');
    it.layoutName = n; it.layoutJson = t;
    if (it.target === 'home') { it.commonJson = ''; try { const c = await fetch(u + 'common.json'); if (c.ok) { const ct = await c.text(); if (Array.isArray(JSON.parse(ct).Files)) it.commonJson = ct; } } catch { } }
    toast('Disposition « ' + n + ' » appliquée', 'ok'); render();
  });
  return sel;
}
const jsonBtn = (it, key, label) => btn(label, guard(async () => { const [f] = await pick('.json,application/json'); if (!f) return; const t = await f.text(); if (!Array.isArray(JSON.parse(t).Files)) throw new Error('Ce fichier n\'est pas une disposition (champ "Files" absent).'); it[key] = t; if (key === 'layoutJson') it.layoutName = f.name.replace(/\.json$/i, ''); toast(label + ' chargé', 'ok'); render(); }), 'sm');

// ---- Carte d'un élément ----
function itemCard(it, n) {
  it.dim ??= 0;
  const dz = h('div', { cls: 'gx-drop', onclick: guard(async () => { const [f] = await pick('image/png,image/jpeg,image/webp,image/gif'); if (f) { await setBg(it, await readUrl(f)); render(); } }),
    ondragover: e => { e.preventDefault(); dz.classList.add('over'); }, ondragleave: () => dz.classList.remove('over'),
    ondrop: guard(async e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && f.type.startsWith('image/')) { await setBg(it, await readUrl(f)); render(); } }) },
    it.bg ? 'Cliquez ou déposez une image pour remplacer l\'arrière-plan' : 'Cliquez ou déposez une image (JPG, PNG, WEBP) — recadrée en 1280×720');
  const sl = (label, key, min, max, step) => h('label', { cls: 'f grow' }, h('span', {}, label), h('input', { type: 'range', min, max, step, value: it[key], oninput: e => { it[key] = +e.target.value; persist(); const p = card.querySelector('.gx-prev'); p.replaceWith(preview(it)); } }));
  const out = h('div');
  const card = h('div', { cls: 'gx-card' },
    h('div', { cls: 'gx-item-head' }, h('b', {}, `${ICO[it.target]} Élément ${n + 1} — ${TARGETS[it.target].label}`), btn('Dupliquer', () => { st.items.splice(n + 1, 0, { ...structuredClone(it), id: uid() }); render(); }, 'sm'), st.items.length > 1 ? btn('Supprimer', () => { st.items.splice(n, 1); render(); }, 'sm danger') : null),
    h('div', { cls: 'gx-two' },
      h('div', {},
        h('div', { cls: 'gx-sub' }, 'Menu'), h('div', { cls: 'gx-chips' }, PARTS.map(t => h('button', { cls: t === it.target ? 'on' : '', onclick: () => { if (t !== it.target) { Object.assign(it, { target: t, layoutName: '', layoutJson: '', commonJson: '', icons: {} }); render(); } } }, ICO[t] + ' ' + TARGETS[t].label))),
        h('div', { cls: 'gx-sub' }, 'Disposition'), h('div', { cls: 'gx-row' }, layoutSelect(it), h('span', { cls: 'dim' }, 'ou'), jsonBtn(it, 'layoutJson', 'JSON'), it.target === 'home' ? jsonBtn(it, 'commonJson', 'JSON common') : null),
        h('p', { cls: 'gx-note' }, it.layoutJson ? `✔ Disposition : ${it.layoutName || 'JSON'}${it.commonJson ? ' + common' : ''}. Aperçu réel fourni par Themezer quand il existe (vos icônes remplacées n'y figurent pas).` : 'Dispositions de la communauté Themezer (2 rangées de jeux, etc.). Prenez la variante (v20) pour un firmware 20.0 ou plus.'),
        h('div', { cls: 'gx-sub' }, 'Arrière-plan'), dz,
        it.bg ? h('div', { cls: 'gx-row' }, sl('Zoom', 'zoom', 1, 3, 0.01), sl('Horizontal', 'px', 0, 1, 0.01), sl('Vertical', 'py', 0, 1, 0.01), sl('Assombrir', 'dim', 0, 0.85, 0.01), btn('Retirer', () => { it.bg = ''; render(); }, 'sm danger')) : null),
      h('div', {}, preview(it),
        h('div', { cls: 'gx-sub' }, 'Remplacements d\'icônes'),
        iconsFor(it.target, st.firmware).length ? h('div', { cls: 'gx-icons' }, iconsFor(it.target, st.firmware).map(ic => h('div', { cls: 'gx-slot', title: ic.label, onclick: guard(async () => { const [f] = await pick('image/png,image/webp,image/svg+xml,image/gif,image/jpeg'); if (f) { it.icons[ic.name] = await readUrl(f); render(); } }) },
          h('div', {}, it.icons[ic.name] ? h('img', { src: it.icons[ic.name] }) : h('span', { html: GLYPH[ic.name] || '⌂' })), h('small', {}, ic.label), h('small', {}, `${ic.w}×${ic.h}`),
          it.icons[ic.name] ? h('u', { onclick: e => { e.stopPropagation(); delete it.icons[ic.name]; render(); }, title: 'Retirer' }, '✕') : null)))
          : h('p', { cls: 'gx-note' }, 'Aucune icône remplaçable pour ce menu.'))),
    h('div', { cls: 'gx-row', style: { marginTop: '14px' } }, btn('⬇ Télécharger ' + it.target + '.nxtheme', guard(async () => {
      needName(); const r = await build(it); if (r.v.some(x => x.lvl === 'err')) return out.replaceChildren(resBox(it, r));
      const path = await call('save', { name: `${safe()}_${it.target}.nxtheme`, filter: 'Thème Switch (*.nxtheme)|*.nxtheme', dir: info.exports }); if (!path) return;
      await writeBytes(path, r.bytes); out.replaceChildren(resBox(it, r, path)); toast('Thème enregistré', 'ok');
    }), 'pri'), btn('Vérifier', guard(async () => { needName(); out.replaceChildren(resBox(it, await build(it))); }))), out);
  return card;
}

function render() {
  persist();
  const y = scrollY, f = (label, key, ph) => h('label', { cls: 'f grow' }, h('span', {}, label), h('input', { value: st[key], placeholder: ph, oninput: e => { st[key] = e.target.value; persist(); } }));
  const packOut = h('div');
  root.replaceChildren(
    h('div', { cls: 'gx-head' }, h('div', { cls: 'gx-logo' }, h('img', { src: 'img/icon.png', cls: 'gx-ico' }), h('div', {}, h('b', {}, 'Switch Themes Studio'), h('small', {}, 'Créez votre thème Nintendo Switch'))),
      btn('⤒ Charger des NXThemes', guard(importNx)), isApp ? btn('🎨 Éditeur avancé', () => location.href = 'index.html', '', 'Calques, panneaux, projets') : '', btn('Tout effacer', guard(async () => { if (await confirmBox('Tout effacer', 'Repartir d\'un thème vide ?', 'Effacer')) { Object.assign(st, { name: '', author: '', items: [newItem()] }); render(); } }), 'danger')),
    h('div', { cls: 'gx-card' }, h('div', { cls: 'gx-step' }, h('i', {}, '1'), h('span', {}, 'Nom & auteur'), h('small', { cls: 'dim' }, st.items.length + ' élément(s)')),
      h('div', { cls: 'gx-row' }, f('Nom du thème *', 'name', 'Mon thème galaxie'), f('Auteur', 'author', 'Votre pseudo'), h('label', { cls: 'f' }, h('span', {}, 'Firmware'), h('select', { onchange: e => { st.firmware = e.target.value; render(); } }, FIRMWARES.map(v => h('option', { value: v, selected: v === st.firmware }, v + '.x')))))),
    h('div', { cls: 'gx-step', style: { margin: '6px 4px 0' } }, h('i', {}, '2'), h('span', {}, 'Ressources — un élément par menu de la console')),
    ...st.items.map(itemCard),
    h('div', {}, btn('＋ Ajouter un autre menu', () => { const used = st.items.map(i => i.target); st.items.push(newItem(PARTS.find(t => !used.includes(t)) || 'home')); render(); })),
    h('div', { cls: 'gx-card' }, h('div', { cls: 'gx-step' }, h('i', {}, '3'), h('span', {}, 'Télécharger et tester')),
      h('div', { cls: 'gx-row' }, btn('📦 Créer le pack pour la carte SD', guard(async () => {
        needName(); const rows = []; let n = 0;
        const fname = it => it.target + (st.items.filter(i => i.target === it.target).length > 1 ? '_' + it.id : '') + '.nxtheme';
        if (!isApp) { const files = {}; for (const it of st.items) { const r = await build(it); if (!r.v.some(x => x.lvl === 'err')) { files[`themes/${safe()}/${fname(it)}`] = r.bytes; n++; } rows.push(resBox(it, r)); } if (n) { download(safe() + '.zip', zip(files)); toast(n + ' fichier(s) dans le pack', 'ok'); } return packOut.replaceChildren(...rows); }
        const dir = join(info.exports, safe());
        for (const it of st.items) { const r = await build(it), bad = r.v.some(x => x.lvl === 'err'); let p = ''; if (!bad) { p = join(dir, 'themes', safe(), fname(it)); await writeBytes(p, r.bytes); n++; } rows.push(resBox(it, r, p)); }
        packOut.replaceChildren(...rows, n ? h('div', { cls: 'gx-row' }, btn('Ouvrir le dossier', () => call('reveal', { path: dir }), 'pri sm')) : null); if (n) toast(n + ' fichier(s) dans le pack', 'ok');
      }), 'pri'), isApp ? btn('Ouvrir le dossier des exports', () => call('reveal', { path: info.exports })) : ''),
      h('p', { cls: 'gx-note' }, isApp ? 'Copiez le dossier « themes » à la racine de la carte SD, puis installez avec NXThemes Installer (emuMMC conseillé). Rien n\'est envoyé ni installé automatiquement.' : 'Le pack est téléchargé en .zip : décompressez-le et copiez le dossier « themes » à la racine de la carte SD, puis installez avec NXThemes Installer (emuMMC conseillé).'), packOut),
    h('footer', { cls: 'gx-foot' },
      h('p', {}, 'Projet créé par Claude (IA d\'Anthropic). Projet original : ', h('a', { href: 'https://github.com/ThemezerNX/Themezer', target: '_blank' }, 'Themezer'), ' — en particulier son ', h('a', { href: 'https://themezer.net/create/switch/theme', target: '_blank' }, 'créateur de thèmes'), '.'),
      h('p', {}, 'Non affilié à Nintendo ni à Themezer. Fourni « tel quel », sans aucune garantie : l\'auteur n\'est pas responsable de ce qui pourrait arriver à votre console, vos données ou votre compte. Utilisation à vos risques.')));
  scrollTo(0, y);
}

// Charge un ou plusieurs .nxtheme existants.
async function importNx() {
  const files = await pick('.nxtheme', true); if (!files.length) return;
  const items = [];
  for (const f of files) {
    let r; try { r = parseNxtheme(new Uint8Array(await f.arrayBuffer())); } catch { r = null; } if (!r || !PARTS.includes(r.info?.Target)) throw new Error(f.name + ' : fichier non reconnu.');
    const it = newItem(r.info.Target); st.name ||= r.info.ThemeName; st.author ||= r.info.Author || '';
    if (r.layoutJson) { it.layoutJson = r.layoutJson; it.layoutName = r.info.LayoutInfo || 'importé'; } if (r.commonJson) it.commonJson = r.commonJson;
    if (r.files['image.jpg']) await setBg(it, bytesUrl(r.files['image.jpg'], 'image/jpeg')); else if (r.files['image.dds']) toast(f.name + ' : fond au format DDS non repris', 'err');
    for (const ic of iconsFor(r.info.Target, 99)) { const b = r.files[ic.name + '.png']; if (b) it.icons[ic.name] = bytesUrl(b, 'image/png'); }
    items.push(it);
  }
  st.items = st.items.length === 1 && !st.items[0].bg && !st.items[0].layoutJson && !Object.keys(st.items[0].icons).length ? items : [...st.items, ...items];
  toast(items.length + ' thème(s) chargé(s)', 'ok'); render();
}

// Test de bout en bout (--smoke) : fond généré, icône, export, relecture.
async function smoke() {
  const R = { steps: [] };
  try {
    const [c, ctx] = mk(1600, 900), g = ctx.createLinearGradient(0, 0, 1600, 900); g.addColorStop(0, '#2b0a5e'); g.addColorStop(1, '#0a3a7a'); ctx.fillStyle = g; ctx.fillRect(0, 0, 1600, 900);
    for (let i = 0; i < 300; i++) { ctx.fillStyle = '#fff'; ctx.fillRect((i * 733) % 1600, (i * 397) % 900, 2, 2); }
    Object.assign(st, { name: 'Test galaxie', author: 'smoke', items: [newItem('home')] }); await setBg(st.items[0], c.toDataURL('image/png')); st.items[0].zoom = 1.3; st.items[0].layoutName = 'Two Row'; st.items[0].layoutJson = '{"PatchName":"Two Row","Files":[]}';
    const [ic, ix] = mk(128, 128); ix.fillStyle = '#8b5cf6'; ix.beginPath(); ix.arc(64, 64, 60, 0, 7); ix.fill(); st.items[0].icons.album = ic.toDataURL('image/png'); render(); R.steps.push('formulaire rempli');
    const r = await build(st.items[0]); R.validation = r.v; if (r.v.some(x => x.lvl === 'err')) throw new Error('validation'); R.steps.push('nxtheme construit et validé');
    const back = parseNxtheme(r.bytes); if (!back.files['image.jpg'] || !back.files['album.png']) throw new Error('contenu manquant'); R.steps.push('fond + icône relus');
    await writeBytes(join(info.data, 'smoke', 'galaxie_home.nxtheme'), r.bytes); R.steps.push('fichier écrit'); await new Promise(x => setTimeout(x, 3500)); R.overlay = !!document.querySelector('.gx-ov')?.naturalWidth; R.ok = true;
  } catch (e) { R.ok = false; R.error = String(e.stack || e); }
  localStorage.removeItem('sts-create'); // ne pas laisser les données de test à l'utilisateur
  call('smokeDone', { text: JSON.stringify(R, null, 1) });
}

guard(async () => { info = await call('info'); render(); if (location.search.includes('smoke')) smoke(); })();
