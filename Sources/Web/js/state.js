// État global, projets, historique (annuler/rétablir), sauvegarde automatique.
import { call, join } from './host.js';
import { TARGETS } from './core/targets.js';

export const S = {
  settings: { theme: 'dark', projDir: '', expDir: '', autosave: true, autosaveSec: 30, grid: false, gridSize: 40, snap: true, zoom: 0, firmware: '20', author: '', recent: [], exports: [] },
  info: null, project: null, path: null, dirty: false, tab: 'home', sel: [], hist: [], hi: -1, lib: [], zoom: 0, mode: 'edit', compare: false, page: 'home', rpanel: 'props', cursor: 0, dumps: {},
};
const L = {};
export const on = (e, f) => (L[e] ??= []).push(f);
export const emit = (e, ...a) => (L[e] || []).forEach(f => f(...a));
export const uid = () => Math.random().toString(36).slice(2, 9);
export const tab = () => S.project.tabs[S.tab];
const emptyTab = () => ({ bg: '#2d2d2d', useBg: false, layers: [], sys: {}, icons: {}, iconPad: {}, iconScale: {}, custom: [], imported: null, games: [] });

export function newProject(name) {
  const tabs = {}; for (const k in TARGETS) tabs[k] = emptyTab();
  return { fmt: 1, id: uid(), name, author: S.settings.author, description: '', firmware: S.settings.firmware, preview: '', common: '', base: 'light', tabs };
}
function migrate(p) { const d = newProject(p.name || 'Projet'); for (const k in d) p[k] ??= d[k]; for (const k in TARGETS) p.tabs[k] = { ...emptyTab(), ...(p.tabs[k] || {}) }; return p; }

export function setProject(p, path, dirty = false) {
  S.project = migrate(p); S.path = path; S.sel = []; S.tab = 'home'; S.compare = false; S.mode = 'edit'; S.zoom = S.settings.zoom;
  S.hist = [{ label: 'Ouverture du projet', json: JSON.stringify(p), t: Date.now() }]; S.hi = 0; S.dirty = dirty; call('dirty', { v: dirty });
  emit('project'); emit('change');
}
export function commit(label) {
  S.hist.length = S.hi + 1; S.hist.push({ label, json: JSON.stringify(S.project), t: Date.now() });
  if (S.hist.length > 80) S.hist.shift();
  S.hi = S.hist.length - 1; S.dirty = true; call('dirty', { v: true }); emit('change');
}
export function goto(i) {
  if (i < 0 || i >= S.hist.length) return;
  S.hi = i; S.project = JSON.parse(S.hist[i].json); S.dirty = true; S.sel = []; call('dirty', { v: true }); emit('change');
}
export const undo = () => goto(S.hi - 1), redo = () => goto(S.hi + 1);

export async function loadSettings() {
  S.info = await call('info');
  try { Object.assign(S.settings, JSON.parse(await call('read', { path: join(S.info.data, 'settings.json') }))); } catch { }
  for (const f of await call('list', { dir: S.info.dumps })) if (f.name.endsWith('.json')) { try { S.dumps[f.name.slice(0, -5)] = JSON.parse(await call('read', { path: f.path })); } catch { } }
  S.settings.projDir ||= S.info.projects; S.settings.expDir ||= S.info.exports;
}
export const saveSettings = () => call('write', { path: join(S.info.data, 'settings.json'), data: JSON.stringify(S.settings) });
function addRecent(path) { S.settings.recent = [path, ...S.settings.recent.filter(x => x !== path)].slice(0, 8); saveSettings(); }
export const autoPath = () => join(S.info.autosave, 'recuperation.json');

export async function save(as) {
  let path = S.path;
  if (!path || as) { path = await call('save', { name: S.project.name + '.stsproj', filter: 'Projet Switch Theme Studio|*.stsproj', dir: S.settings.projDir }); if (!path) return false; }
  await S.beforeSave?.(S.project);
  await call('write', { path, data: JSON.stringify(S.project) });
  S.path = path; S.dirty = false; call('dirty', { v: false }); call('del', { path: autoPath() }).catch(() => { }); addRecent(path); emit('change'); return true;
}
export async function openPath(path) {
  const p = JSON.parse(await call('read', { path }));
  if (!p || typeof p.tabs !== 'object') throw new Error('Fichier projet invalide');
  setProject(p, path); addRecent(path);
}
export async function autosave() {
  if (S.project && S.dirty && S.settings.autosave) await call('write', { path: autoPath(), data: JSON.stringify({ path: S.path, t: Date.now(), project: S.project }) });
}
export async function readRecovery() { try { return JSON.parse(await call('read', { path: autoPath() })); } catch { return null; } }
