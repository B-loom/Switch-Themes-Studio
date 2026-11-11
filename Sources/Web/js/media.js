// Bibliothèque de médias + rendu réel (canvas) des images exportées.
import { S, emit } from './state.js';
import { call } from './host.js';
import { h, btn, modal, guard } from './ui.js';
import { buildLayout, buildNxtheme, paneChanged } from './core/nxtheme.js';
import { iconsFor } from './core/targets.js';

export const kind = n => /\.mp4$/i.test(n) ? 'video' : /\.(png|jpe?g|webp|gif|svg)$/i.test(n) ? 'image' : null;
export const libUrl = n => '/lib/' + encodeURIComponent(n);
export async function refreshLib() { S.lib = (await call('list', { dir: S.info.lib })).filter(f => kind(f.name)); emit('lib'); }
export async function importMedia() {
  const paths = await call('open', { filter: 'Médias|*.png;*.jpg;*.jpeg;*.webp;*.gif;*.mp4;*.svg', multi: true });
  if (!paths?.length) return [];
  const names = await call('import', { paths }); await refreshLib(); return names;
}
const cache = new Map();
export function loadMedia(name) { // Promise<img|video> prêt à être dessiné
  if (!cache.has(name)) cache.set(name, new Promise((res, rej) => {
    const bad = () => { cache.delete(name); rej(new Error('Média illisible : ' + name)); };
    if (kind(name) === 'video') { const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.onloadeddata = () => res(v); v.onerror = bad; v.src = libUrl(name); }
    else { const i = new Image(); i.onload = () => res(i); i.onerror = bad; i.src = libUrl(name); }
  }));
  return cache.get(name);
}
export const natural = m => ({ w: m.videoWidth || m.naturalWidth || 512, h: m.videoHeight || m.naturalHeight || 512 });
export const thumb = (name, cls = 'thumb') => kind(name) === 'video'
  ? h('video', { cls, src: libUrl(name), muted: true, loop: true, onmouseenter: e => e.target.play(), onmouseleave: e => e.target.pause() })
  : h('img', { cls, src: libUrl(name), loading: 'lazy' });

export const pickMedia = () => modal('Choisir un média', close => {
  const grid = h('div', { cls: 'grid pick' });
  const fill = () => grid.replaceChildren(...(S.lib.length ? S.lib.map(f => h('div', { cls: 'card', onclick: () => close(f.name), title: f.name }, thumb(f.name), h('small', {}, f.name))) : [h('p', { cls: 'dim' }, 'Bibliothèque vide : importez des images.')]));
  fill();
  return [grid, h('div', { cls: 'row end' }, btn('Importer…', guard(async () => { await importMedia(); fill(); })), btn('Fermer', () => close(null)))];
});

const mk = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return [c, c.getContext('2d')]; };
export const canvasBytes = (c, type, q) => new Promise((r, j) => c.toBlob(async b => b ? r(new Uint8Array(await b.arrayBuffer())) : j(new Error('Encodage image impossible')), type, q));

export async function renderBg(st) { // fond + calques visibles -> canvas 1280x720
  const [c, ctx] = mk(1280, 720); ctx.fillStyle = st.bg; ctx.fillRect(0, 0, 1280, 720);
  for (const l of st.layers) {
    if (!l.vis) continue;
    ctx.save(); ctx.translate(l.x + l.w / 2, l.y + l.h / 2); ctx.rotate(l.rot * Math.PI / 180); ctx.globalAlpha = l.op;
    if (l.type === 'rect') { ctx.fillStyle = l.color; ctx.fillRect(-l.w / 2, -l.h / 2, l.w, l.h); }
    else if (l.type === 'text') { ctx.fillStyle = l.color; ctx.font = `${l.size}px "Segoe UI",sans-serif`; ctx.textBaseline = 'top'; l.text.split('\n').forEach((s, i) => ctx.fillText(s, -l.w / 2, -l.h / 2 + i * l.size * 1.2 + l.size * 0.1)); }
    else { const m = await loadMedia(l.src), n = natural(m), k = l.crop; ctx.drawImage(m, k[0] * n.w, k[1] * n.h, n.w * (1 - k[0] - k[2]), n.h * (1 - k[1] - k[3]), -l.w / 2, -l.h / 2, l.w, l.h); }
    ctx.restore();
  }
  return c;
}
async function fitPng(name, w, hh, pad, cover) {
  const m = await loadMedia(name), n = natural(m), [c, ctx] = mk(w, hh);
  const s = (cover ? Math.max : Math.min)(w / n.w, hh / n.h) * (1 - pad);
  ctx.drawImage(m, (w - n.w * s) / 2, (hh - n.h * s) / 2, n.w * s, n.h * s);
  return canvasBytes(c, 'image/png');
}
export const hasContent = (t, p) => { const st = p.tabs[t]; return !!(st.layers.length || st.useBg || Object.values(st.icons).some(Boolean) || st.imported || Object.values(st.sys).some(paneChanged) || (t === 'home' && p.common.trim())); };

// Assemble le véritable fichier .nxtheme d'une partie.
export async function buildPart(t, p) {
  const st = p.tabs[t], meta = { name: p.name, author: p.author, id: p.id, firmware: p.firmware }, parts = { icons: {} };
  if (st.layers.some(l => l.vis) || st.useBg) parts.image = await canvasBytes(await renderBg(st), 'image/jpeg', 0.92);
  const lay = buildLayout(t, st, meta); if (lay) parts.layout = lay;
  if (t === 'home' && p.common.trim()) parts.common = JSON.parse(p.common);
  for (const ic of iconsFor(t, p.firmware)) if (st.icons[ic.name]) parts.icons[ic.name] = await fitPng(st.icons[ic.name], ic.w, ic.h, st.iconPad[ic.name] || 0, false);
  if (p.preview) parts.preview = await fitPng(p.preview, 1280, 720, 0, true);
  return buildNxtheme(t, meta, parts);
}
