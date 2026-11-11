// Télécharge les dispositions publiques Themezer (github.com/ThemezerNX/Layouts, licence MPL-2.0) dans Assets/layouts
// pour que la galerie et les aperçus fonctionnent hors ligne.   Usage : node Build/fetch-layouts.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'Assets', 'layouts');
const RAW = 'https://raw.githubusercontent.com/ThemezerNX/Layouts/master/';
const tree = (await (await fetch('https://api.github.com/repos/ThemezerNX/Layouts/git/trees/master?recursive=1')).json()).tree;
const files = tree.filter(x => /^targets\/[^/]+\/[^/_][^/]*\/(layout\.json|common\.json|overlay\.png|details\.json)$/.test(x.path) && !/[<>:"|?*]/.test(x.path));
const index = {}; let done = 0, bytes = 0;
const get = async (p, dest) => { const r = await fetch(RAW + p.split('/').map(encodeURIComponent).join('/')); if (!r.ok) throw new Error(p + ' : ' + r.status); const b = Buffer.from(await r.arrayBuffer()); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, b); bytes += b.length; done++; };
fs.rmSync(out, { recursive: true, force: true });
for (let i = 0; i < files.length; i += 8) await Promise.all(files.slice(i, i + 8).map(f => get(f.path, path.join(out, f.path.slice('targets/'.length)))));
await get('LICENSE', path.join(out, 'LICENSE-ThemezerNX-Layouts.txt'));
for (const f of files) { const [, folder, name, file] = f.path.split('/'); const e = ((index[folder] ??= {})[name] ??= { name }); if (file === 'overlay.png') e.overlay = true; if (file === 'common.json') e.common = true; if (file === 'layout.json') e.layout = true; }
const idx = Object.fromEntries(Object.entries(index).map(([k, v]) => [k, Object.values(v).filter(e => e.layout && e.name !== 'Default').sort((a, b) => a.name.localeCompare(b.name))]));
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(idx));
console.log(`${done} fichiers, ${(bytes / 1e6).toFixed(1)} Mo ->`, out, Object.entries(idx).map(([k, v]) => k + ':' + v.length).join(' '));
