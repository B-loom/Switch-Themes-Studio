// Pages : Accueil, Mes projets, Bibliothèque, Exportations, Paramètres, À propos.
import { S, emit, newProject, setProject, openPath, save, saveSettings, readRecovery, autoPath } from './state.js';
import { h, btn, toast, guard, modal, confirmBox, ask } from './ui.js';
import { call, join, writeBytes } from './host.js';
import { TARGETS, PARTS, FIRMWARES } from './core/targets.js';
import { validateNxtheme, validateTab } from './core/nxtheme.js';
import { importMedia, refreshLib, thumb, kind, libUrl, buildPart, hasContent, pickMedia } from './media.js';
import { addImage } from './editor.js';

export const go = p => { S.page = p; emit('nav'); };
const okLeave = async () => !S.project || !S.dirty || await confirmBox('Modifications non enregistrées', 'Le projet en cours contient des modifications non enregistrées. Continuer sans enregistrer ?', 'Continuer');
export const actNew = guard(async () => { const v = await ask('Nouveau projet', [['name', 'Nom du thème', 'Mon thème']]); if (!v?.name || !await okLeave()) return; setProject(newProject(v.name), null, true); go('editor'); });
export const actOpen = guard(async path => { if (typeof path !== 'string') { const f = await call('open', { filter: 'Projet Switch Theme Studio|*.stsproj', dir: S.settings.projDir }); if (!f?.length) return; path = f[0]; } if (!await okLeave()) return; await openPath(path); go('editor'); });
const base = p => p.split('\\').pop();
const page = (title, ...c) => h('div', { cls: 'page' }, h('h2', {}, title), c);
const later = (el, fn) => { fn().then(x => el.replaceChildren(...[x].flat())).catch(e => el.replaceChildren(h('p', { cls: 'warn' }, e.message))); return el; };

export const PAGES = {
  home: () => page('Switch Theme Studio',
    h('p', { cls: 'dim' }, 'Créez des thèmes Nintendo Switch et exportez de vrais fichiers .nxtheme pour NXThemes Installer.'),
    h('div', { cls: 'row' }, btn('＋ Nouveau projet', actNew, 'pri big'), btn('Ouvrir un projet…', actOpen, 'big'), S.project ? btn('Reprendre « ' + S.project.name + ' »', () => go('editor'), 'big') : null),
    later(h('div'), async () => { const r = await readRecovery(); return r?.project ? h('div', { cls: 'banner' }, `Récupération disponible : « ${r.project.name} » (sauvegarde automatique du ${new Date(r.t).toLocaleString('fr-FR')}).`, btn('Récupérer', guard(async () => { if (!await okLeave()) return; setProject(r.project, r.path, true); go('editor'); }), 'pri sm'), btn('Ignorer', guard(async () => { await call('del', { path: autoPath() }); go('home'); }), 'sm')) : []; }),
    h('h3', {}, 'Projets récents'),
    S.settings.recent.length ? S.settings.recent.map(p => h('div', { cls: 'lrow', onclick: () => actOpen(p) }, h('span', { cls: 'grow' }, base(p)), h('small', { cls: 'dim' }, p))) : h('p', { cls: 'dim' }, 'Aucun projet récent.')),

  projects: () => page('Mes projets', h('div', { cls: 'row' }, btn('＋ Nouveau', actNew, 'pri'), btn('Importer / ouvrir…', actOpen), btn('Ouvrir le dossier', () => call('reveal', { path: S.settings.projDir }))),
    later(h('div', { cls: 'list' }), async () => {
      const fs = (await call('list', { dir: S.settings.projDir })).filter(f => f.name.endsWith('.stsproj')).sort((a, b) => b.mtime - a.mtime);
      return fs.length ? fs.map(f => h('div', { cls: 'lrow' }, h('span', { cls: 'grow' }, f.name.replace('.stsproj', '')), h('small', { cls: 'dim' }, new Date(f.mtime).toLocaleString('fr-FR')),
        btn('Ouvrir', () => actOpen(f.path), 'sm pri'),
        btn('Dupliquer', guard(async () => { const p = JSON.parse(await call('read', { path: f.path })); p.name += ' (copie)'; p.id = Math.random().toString(36).slice(2, 9); await call('write', { path: f.path.replace(/\.stsproj$/, ' (copie).stsproj'), data: JSON.stringify(p) }); go('projects'); }), 'sm'),
        btn('Supprimer', guard(async () => { if (await confirmBox('Supprimer le projet', `Supprimer définitivement « ${f.name} » ?`, 'Supprimer')) { await call('del', { path: f.path }); go('projects'); } }), 'sm danger'))) : h('p', { cls: 'dim' }, 'Aucun projet dans ' + S.settings.projDir);
    })),

  library: () => page('Bibliothèque', h('div', { cls: 'row' }, btn('Importer des médias…', guard(async () => { const n = await importMedia(); if (n.length) toast(n.length + ' média(s) importé(s)', 'ok'); go('library'); }), 'pri'), h('span', { cls: 'dim' }, 'PNG, JPG, WEBP, GIF, SVG, MP4 — import multiple pris en charge.')),
    h('p', { cls: 'warn' }, 'GIF et MP4 sont lus dans l\'éditeur, mais le format NXTheme n\'accepte que des images fixes : seule une image est exportée.'),
    h('div', { cls: 'grid' }, S.lib.map(f => h('div', { cls: 'card' }, h('div', { onclick: () => modal(f.name, close => [kind(f.name) === 'video' ? h('video', { cls: 'bigprev', src: libUrl(f.name), controls: true, autoplay: true, loop: true }) : h('img', { cls: 'bigprev', src: libUrl(f.name) }), h('div', { cls: 'row end' }, btn('Fermer', () => close()))]) }, thumb(f.name)), h('small', { title: f.name }, f.name), h('small', { cls: 'dim' }, (f.size / 1024).toFixed(0) + ' Ko'),
      h('div', { cls: 'row' }, btn('Utiliser', guard(async () => { if (!S.project) throw new Error('Ouvrez ou créez d\'abord un projet.'); if (TARGETS[S.tab].jsonOnly) S.tab = 'home'; await addImage(f.name); go('editor'); }), 'sm pri', 'Ajouter comme calque dans l\'onglet courant'),
        btn('🗑', guard(async () => { if (await confirmBox('Supprimer le média', `Supprimer « ${f.name} » de la bibliothèque ? Les projets qui l'utilisent ne pourront plus l'afficher.`, 'Supprimer')) { await call('del', { path: f.path }); await refreshLib(); go('library'); } }), 'sm danger')))),
      S.lib.length ? null : h('p', { cls: 'dim' }, 'Bibliothèque vide.'))),

  exports: () => {
    if (!S.project) return page('Exportations', h('p', { cls: 'dim' }, 'Ouvrez un projet pour exporter.'), log());
    const p = S.project, sel = Object.fromEntries(PARTS.map(t => [t, hasContent(t, p)])), out = h('div', { cls: 'results' });
    const meta = (label, k, tag = 'input') => h('label', { cls: 'f' }, h('span', {}, label), h(tag, { value: p[k], rows: 3, onchange: e => { p[k] = e.target.value; emit('meta'); } }, tag === 'textarea' ? p[k] : null));
    const run = write => guard(async pack => {
      const parts = PARTS.filter(t => sel[t]); if (!parts.length) throw new Error('Cochez au moins une partie.');
      if (!p.name.trim()) throw new Error('Le nom du thème est obligatoire.');
      const safe = p.name.replace(/[\\/:*?"<>|]/g, '_').trim(), root = join(S.settings.expDir, safe), dir = pack ? join(root, 'themes', safe) : root, done = [];
      out.replaceChildren(h('p', {}, 'Génération…'));
      const rows = [];
      for (const t of parts) {
        const bytes = await buildPart(t, p), v = [...validateNxtheme(bytes, p.firmware), ...validateTab(t, p.tabs[t], p)]; const bad = v.some(x => x.lvl === 'err');
        let path = '';
        if (write && !bad) { path = join(dir, (pack ? '' : safe + '_') + t + '.nxtheme'); await writeBytes(path, bytes); done.push(t); }
        rows.push(h('div', { cls: 'res' }, h('b', {}, `${TARGETS[t].label} (${t}.nxtheme) — ${(bytes.length / 1024).toFixed(0)} Ko ${bad ? '— NON EXPORTÉ' : path ? '— écrit' : ''}`), v.map(x => h('div', { cls: x.lvl }, (x.lvl === 'err' ? '✖ ' : x.lvl === 'warn' ? '⚠ ' : '✔ ') + x.msg)), path ? h('small', { cls: 'mono' }, path) : null));
      }
      if (write && done.length) {
        if (pack) await call('write', { path: join(root, 'LISEZMOI.txt'), data: `${p.name}\r\nAuteur : ${p.author}\r\n${p.description}\r\n\r\nInstallation (manuelle) :\r\n1. Copiez le dossier « themes » à la racine de la carte SD de la Switch (fusionnez-le avec l'existant).\r\n2. Lancez NXThemes Installer depuis le Homebrew Menu (emuMMC recommandé).\r\n3. Ouvrez « ${safe} » et installez les parties voulues, puis redémarrez.\r\nParties : ${done.join(', ')}\r\nFirmware visé : ${p.firmware}.x — Généré par Switch Theme Studio.\r\n` });
        S.settings.exports = [{ name: p.name, t: Date.now(), dir: root, parts: done, pack: !!pack }, ...S.settings.exports].slice(0, 20); await saveSettings();
        rows.push(h('div', { cls: 'row' }, btn('Ouvrir le dossier', () => call('reveal', { path: root }), 'pri sm')));
        toast(done.length + ' fichier(s) exporté(s)', 'ok');
      }
      out.replaceChildren(...rows);
    });
    return page('Exportations',
      h('div', { cls: 'cols' }, h('div', {}, meta('Nom du thème', 'name'), meta('Auteur', 'author'), meta('Description', 'description', 'textarea'),
        h('label', { cls: 'f' }, h('span', {}, 'Firmware de la console'), h('select', { onchange: e => { p.firmware = e.target.value; emit('meta'); go('exports'); } }, FIRMWARES.map(f => h('option', { value: f, selected: f === p.firmware }, f + '.x')))),
        h('div', { cls: 'row' }, p.preview ? thumb(p.preview, 'ithumb') : h('div', { cls: 'ithumb empty' }, '∅'), btn('Image de présentation…', guard(async () => { const n = await pickMedia(); if (n) { p.preview = n; emit('meta'); go('exports'); } }), 'sm'), p.preview ? btn('Retirer', () => { p.preview = ''; emit('meta'); go('exports'); }, 'sm') : null)),
      h('div', {}, h('h4', {}, 'Parties à exporter'), PARTS.map(t => h('label', { cls: 'f chk' }, h('input', { type: 'checkbox', checked: sel[t], onchange: e => sel[t] = e.target.checked }), h('span', {}, `${TARGETS[t].label} → ${t}.nxtheme`), hasContent(t, p) ? null : h('small', { cls: 'dim' }, ' (vide)'))),
        h('p', { cls: 'dim' }, 'Dossier : ' + S.settings.expDir))),
      h('div', { cls: 'row' }, btn('Vérifier la compatibilité', () => run(false)(false)), btn('Exporter les .nxtheme', () => run(true)(false), 'pri'), btn('Créer un pack prêt pour la SD', () => run(true)(true), 'pri')),
      h('p', { cls: 'dim' }, 'Rien n\'est jamais envoyé ni installé sur la console : vous copiez vous-même le dossier sur la carte SD.'), out, log());
  },

  settings: () => {
    const s = S.settings, up = (k, f = x => x) => e => { s[k] = f(e.target.type === 'checkbox' ? e.target.checked : e.target.value); saveSettings(); emit('settings'); };
    const dir = (label, k) => h('label', { cls: 'f' }, h('span', {}, label), h('div', { cls: 'row' }, h('input', { value: s[k], readonly: true, cls: 'grow' }), btn('Changer…', guard(async () => { const d = await call('folder'); if (d) { s[k] = d; await saveSettings(); go('settings'); } }), 'sm')));
    return page('Paramètres', h('div', { cls: 'cols' },
      h('div', {}, h('h4', {}, 'Général'),
        h('label', { cls: 'f' }, h('span', {}, 'Apparence'), h('select', { onchange: up('theme') }, [['dark', 'Sombre'], ['light', 'Clair']].map(([v, l]) => h('option', { value: v, selected: s.theme === v }, l)))),
        h('label', { cls: 'f' }, h('span', {}, 'Langue'), h('select', {}, h('option', {}, 'Français'))), h('p', { cls: 'dim' }, 'Seul le français est disponible dans cette version.'),
        dir('Dossier des projets', 'projDir'), dir('Dossier d\'exportation', 'expDir'),
        h('label', { cls: 'f' }, h('span', {}, 'Auteur par défaut'), h('input', { value: s.author, onchange: up('author') })),
        h('label', { cls: 'f' }, h('span', {}, 'Firmware par défaut'), h('select', { onchange: up('firmware') }, FIRMWARES.map(f => h('option', { value: f, selected: f === s.firmware }, f + '.x'))))),
      h('div', {}, h('h4', {}, 'Éditeur'),
        h('label', { cls: 'f chk' }, h('input', { type: 'checkbox', checked: s.autosave, onchange: up('autosave') }), h('span', {}, 'Sauvegarde automatique (récupération)')),
        h('label', { cls: 'f' }, h('span', {}, 'Intervalle (secondes)'), h('input', { type: 'number', min: 5, value: s.autosaveSec, onchange: up('autosaveSec', v => Math.max(5, +v || 30)) })),
        h('label', { cls: 'f chk' }, h('input', { type: 'checkbox', checked: s.grid, onchange: up('grid') }), h('span', {}, 'Afficher la grille')),
        h('label', { cls: 'f' }, h('span', {}, 'Pas de la grille (px)'), h('input', { type: 'number', min: 4, value: s.gridSize, onchange: up('gridSize', v => Math.max(4, +v || 40)) })),
        h('label', { cls: 'f chk' }, h('input', { type: 'checkbox', checked: s.snap, onchange: up('snap') }), h('span', {}, 'Magnétisme (grille et repères)')),
        h('label', { cls: 'f' }, h('span', {}, 'Zoom par défaut'), h('select', { onchange: up('zoom', v => +v) }, [[0, 'Ajusté à la fenêtre'], [0.5, '50 %'], [0.75, '75 %'], [1, '100 %']].map(([v, l]) => h('option', { value: v, selected: s.zoom === v }, l)))),
        h('h4', {}, 'Outils externes'), h('p', { cls: 'dim' }, 'Aucun outil externe requis : l\'encodage SARC/Yaz0 et la génération .nxtheme sont intégrés.'),
        h('h4', {}, 'Données'), h('div', { cls: 'row' }, btn('Ouvrir le dossier de données', () => call('reveal', { path: S.info.data }), 'sm')))));
  },

  about: () => page('À propos', later(h('div'), async () => {
    const [v, cl] = await Promise.all(['/VERSION', '/CHANGELOG.md'].map(u => fetch(u).then(r => r.text())));
    return [h('p', {}, h('b', {}, 'Switch Theme Studio ' + v.trim()), ' — éditeur de thèmes Nintendo Switch (format NXTheme v17).'),
      h('p', { cls: 'dim' }, 'Formats étudiés à partir de SwitchThemeInjector / NXThemes Installer (exelix11). Aucun fichier système Nintendo n\'est inclus ni redistribué. Logiciel non affilié à Nintendo.'),
      h('h3', {}, 'Historique des versions'), h('pre', { cls: 'json tall' }, cl)];
  })),
};
function log() {
  const e = S.settings.exports;
  return h('div', {}, h('h3', {}, 'Exportations récentes'), e.length ? e.map(x => h('div', { cls: 'lrow' }, h('span', { cls: 'grow' }, `${x.name} — ${x.parts.join(', ')}${x.pack ? ' (pack)' : ''}`), h('small', { cls: 'dim' }, new Date(x.t).toLocaleString('fr-FR')), btn('Ouvrir', () => call('reveal', { path: x.dir }), 'sm'))) : h('p', { cls: 'dim' }, 'Aucune exportation pour le moment.'));
}

// ---- Accueil et Mes projets (cartes avec miniature) ----
const parts = p => PARTS.filter(t => { try { return hasContent(t, p); } catch { return false; } });
const dup = f => guard(async () => { const p = JSON.parse(await call('read', { path: f.path })); p.name += ' (copie)'; p.id = Math.random().toString(36).slice(2, 9); await call('write', { path: f.path.replace(/\.stsproj$/, ' (copie).stsproj'), data: JSON.stringify(p) }); go(S.page); });
const del = f => guard(async () => { if (await confirmBox('Supprimer le projet', `Supprimer définitivement « ${f.name} » ?`, 'Supprimer')) { await call('del', { path: f.path }); S.settings.recent = S.settings.recent.filter(x => x !== f.path); await saveSettings(); go(S.page); } });
async function cards(files, actions) {
  const out = await Promise.all(files.map(async f => {
    try {
      const p = JSON.parse(await call('read', { path: f.path })); if (!p.tabs) return null;
      const stop = fn => e => { e.stopPropagation(); fn(); };
      return h('div', { cls: 'pcard', 'data-name': (p.name || '').toLowerCase(), onclick: () => actOpen(f.path), title: f.path }, p.thumb ? h('img', { src: p.thumb }) : h('div', { cls: 'noth' }, '🎨'),
        h('div', { cls: 'pc-b' }, h('b', {}, p.name || f.name), h('small', { cls: 'dim' }, [p.author, f.mtime ? new Date(f.mtime).toLocaleDateString('fr-FR') : '', 'fw ' + (p.firmware || '?')].filter(Boolean).join(' · ')),
          h('div', { cls: 'row wrap' }, parts(p).map(t => h('small', { cls: 'tag' }, TARGETS[t].label)), parts(p).length ? null : h('small', { cls: 'dim' }, 'vide')),
          actions ? h('div', { cls: 'row' }, btn('Ouvrir', stop(() => actOpen(f.path)), 'sm pri'), btn('Dupliquer', stop(dup(f)), 'sm'), btn('🗑', stop(del(f)), 'sm danger', 'Supprimer')) : null));
    } catch { return null; }
  }));
  return out.filter(Boolean);
}
const tile = (ico, title, sub, fn, cls = '') => h('button', { cls: 'tile ' + cls, onclick: fn }, h('i', {}, ico), h('b', {}, title), h('small', {}, sub));
PAGES.home = () => h('div', { cls: 'page wide' },
  h('div', { cls: 'hero' }, h('div', {}, h('h1', {}, 'Switch Theme Studio'), h('p', {}, 'Créez votre thème Nintendo Switch, visualisez-le, puis exportez de vrais fichiers .nxtheme pour NXThemes Installer.')), h('div', { cls: 'hero-art' }, h('i'), h('i'), h('i'), h('i'))),
  h('div', { cls: 'tiles' }, tile('＋', 'Nouveau projet', 'Partir d\'un thème vierge', actNew, 'pri'), tile('📂', 'Ouvrir', 'Reprendre un fichier .stsproj', actOpen), S.project ? tile('🎨', 'Continuer', '« ' + S.project.name + ' »', () => go('editor')) : null, tile('🖼', 'Bibliothèque', S.lib.length + ' média(s) importé(s)', () => go('library')), tile('📦', 'Exporter', 'Créer le pack pour la carte SD', () => go('exports'))),
  later(h('div'), async () => { const r = await readRecovery(); return r?.project ? h('div', { cls: 'banner' }, `Récupération disponible : « ${r.project.name} » (sauvegarde automatique du ${new Date(r.t).toLocaleString('fr-FR')}).`, btn('Récupérer', guard(async () => { if (!await okLeave()) return; setProject(r.project, r.path, true); go('editor'); }), 'pri sm'), btn('Ignorer', guard(async () => { await call('del', { path: autoPath() }); go('home'); }), 'sm')) : []; }),
  h('h3', {}, 'Projets récents'),
  later(h('div', { cls: 'pgrid' }), async () => { const c = await cards(S.settings.recent.map(p => ({ path: p, name: base(p) })), false); return c.length ? c : h('p', { cls: 'dim' }, 'Aucun projet récent. Enregistrez un projet (Ctrl+S) pour le retrouver ici.'); }),
  h('h3', {}, 'Comment ça marche'),
  h('div', { cls: 'steps' }, [['1', 'Composer', 'Ajoutez un fond, vos images, vos icônes ; déplacez ou supprimez les boutons de chaque page.'], ['2', 'Vérifier', 'Exportations → « Vérifier la compatibilité » contrôle chaque fichier avant écriture.'], ['3', 'Installer', 'Copiez le dossier « themes » sur la carte SD puis installez avec NXThemes Installer.']].map(([n, t, d]) => h('div', {}, h('i', {}, n), h('b', {}, t), h('small', { cls: 'dim' }, d)))));
PAGES.projects = () => {
  const grid = h('div', { cls: 'pgrid' }), q = h('input', { placeholder: 'Rechercher un projet…', cls: 'grow', oninput: () => grid.querySelectorAll('.pcard').forEach(c => c.style.display = c.dataset.name.includes(q.value.toLowerCase()) ? '' : 'none') });
  later(grid, async () => { const fs = (await call('list', { dir: S.settings.projDir })).filter(f => f.name.endsWith('.stsproj')).sort((a, b) => b.mtime - a.mtime), c = await cards(fs, true); return c.length ? c : h('div', { cls: 'emptybox' }, h('i', {}, '📁'), h('b', {}, 'Aucun projet enregistré'), h('small', { cls: 'dim' }, 'Les projets enregistrés dans ' + S.settings.projDir + ' apparaissent ici.'), btn('＋ Créer mon premier projet', actNew, 'pri')); });
  return h('div', { cls: 'page wide' }, h('h2', {}, 'Mes projets'), h('div', { cls: 'row' }, btn('＋ Nouveau', actNew, 'pri'), btn('Importer / ouvrir…', actOpen), btn('Ouvrir le dossier', () => call('reveal', { path: S.settings.projDir })), q), grid);
};
