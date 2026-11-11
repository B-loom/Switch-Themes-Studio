// Récolte les noms de fichiers bflyt / panneaux utilisés par les layouts publics Themezer (noms réels, pas de données Nintendo).
import fs from 'fs';
const MAP = { ResidentMenu: 'home', Entrance: 'lock', Flaunch: 'apps', Set: 'set', Notification: 'news', MyPage: 'user', Psl: 'psl' };
const tree = await (await fetch('https://api.github.com/repos/ThemezerNX/Layouts/git/trees/master?recursive=1')).json();
const paths = tree.tree.map(x => x.path).filter(p => /^targets\/.*\.json$/.test(p) && !p.endsWith('details.json'));
const K = {}; // cible -> fichier -> Map(panneau -> occurrences)
let n = 0;
await Promise.all(paths.map(async p => {
  const folder = p.split('/')[1], t = p.endsWith('common.json') ? 'common' : MAP[folder]; if (!t) return;
  const txt = await (await fetch('https://raw.githubusercontent.com/ThemezerNX/Layouts/master/' + p.split('/').map(encodeURIComponent).join('/'))).text();
  let file = null; n++;
  for (const m of txt.matchAll(/"(FileName|PaneName)"\s*:\s*"([^"]+)"/g)) {
    if (m[1] === 'FileName') file = m[2];
    else if (file && /^blyt\/.+\.bflyt$/.test(file)) { const mm = (K[t] ??= {})[file] ??= new Map(); mm.set(m[2], (mm.get(m[2]) || 0) + 1); }
  }
}));
const out = {};
for (const t of Object.keys(K).sort()) { out[t] = {}; for (const f of Object.keys(K[t]).sort()) out[t][f] = [...K[t][f].keys()].sort(); }
fs.writeFileSync(process.argv[2], '// Généré par Build/harvest-panes.mjs : noms de panneaux réels relevés dans les layouts publics (github.com/ThemezerNX/Layouts).\n// Ils servent à proposer des panneaux quand aucun dump de la console n\'est importé. Aucune position d\'origine n\'y figure.\nexport const KNOWN = ' + JSON.stringify(out) + ';\n');
console.log(n + ' fichiers lus'); for (const t in out) console.log(t, Object.keys(out[t]).length + ' fichiers,', Object.values(out[t]).reduce((s, a) => s + a.length, 0) + ' panneaux');
console.log('set:', Object.entries(out.set || {}).map(([f, a]) => f.slice(5, -6) + '[' + a.slice(0, 6).join(',') + ']').slice(0, 8).join(' '));
console.log('user:', Object.entries(out.user || {}).map(([f, a]) => f.slice(5, -6) + '[' + a.slice(0, 6).join(',') + ']').slice(0, 8).join(' '));
