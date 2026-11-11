// Tests du cœur (Node, sans dépendance) :  node Tests/run-tests.mjs
import { yaz0Encode, yaz0Decode, sarcPack, sarcUnpack } from '../Sources/Web/js/core/binary.js';
import { buildNxtheme, validateNxtheme, buildLayout, jpegInfo, validateTab, parseNxtheme } from '../Sources/Web/js/core/nxtheme.js';
import { parseBflyt, readSzsLayouts } from '../Sources/Web/js/core/bflyt.js';
import { zip } from '../Sources/Web/js/host.js';
import { TARGETS, PARTS, SYS_DEF, appletDefs } from '../Sources/Web/js/core/targets.js';

let fail = 0;
const t = (name, fn) => { try { fn(); console.log('  ok  ' + name); } catch (e) { fail++; console.log('ECHEC ' + name + ' : ' + e.message); } };
const eq = (a, b, m = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m} attendu ${JSON.stringify(b)}, obtenu ${JSON.stringify(a)}`); };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const rnd = n => Uint8Array.from({ length: n }, (_, i) => (i * 7919 + (i >> 3) * 31) & 255);
// JPEG factice : SOI + SOF0 (baseline) ou SOF2 (progressif) avec dimensions données.
const jpg = (w, h, sof = 0xc0) => Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, sof, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0, 0, 0, 0xff, 0xd9]);
const png = (w, h) => { const b = new Uint8Array(33); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); new DataView(b.buffer).setUint32(16, w); new DataView(b.buffer).setUint32(20, h); return b; };
const meta = { name: 'Test', author: 'moi', id: 'abc', firmware: '20' };
const tabSt = o => ({ bg: '#000', layers: [], sys: {}, icons: {}, iconPad: {}, iconScale: {}, custom: [], imported: null, ...o });
const errs = v => v.filter(x => x.lvl === 'err').map(x => x.msg);

t('Yaz0 : aller-retour (répétitif, aléatoire, vide, long)', () => {
  for (const d of [new Uint8Array(5000).fill(7), rnd(70000), new Uint8Array(0), new TextEncoder().encode('abcabcabc'.repeat(900)), Uint8Array.from([1, 2])]) if (!same(yaz0Decode(yaz0Encode(d)), d)) throw new Error('différence, taille ' + d.length);
});
t('Yaz0 : compresse réellement les données répétitives', () => { if (yaz0Encode(new Uint8Array(10000)).length > 400) throw new Error('pas de compression'); });
t('SARC : aller-retour, tri par hash et alignement', () => {
  const f = { 'info.json': rnd(13), 'image.jpg': rnd(4001), 'layout.json': rnd(77), 'album.png': rnd(5) }, s = sarcPack(f), u = sarcUnpack(s);
  eq(Object.keys(u).sort(), Object.keys(f).sort()); for (const k in f) if (!same(u[k], f[k])) throw new Error(k);
  const dv = new DataView(s.buffer); let prev = -1; for (let i = 0; i < 4; i++) { const hsh = dv.getUint32(0x20 + i * 16, true); if (hsh <= prev) throw new Error('hash non triés'); prev = hsh; }
  eq(dv.getUint32(12, true) % 16, 0, 'offset données');
});
t('SARC : hash connu (info.json, clé 0x65)', () => { let r = 0; for (const c of 'info.json') r = (Math.imul(r, 0x65) + c.charCodeAt(0)) >>> 0; eq(new DataView(sarcPack({ 'info.json': rnd(1) }).buffer).getUint32(0x20, true), r); });
t('NXTheme : toutes les parties produisent un conteneur valide', () => {
  for (const p of PARTS) { const v = validateNxtheme(buildNxtheme(p, meta, { image: jpg(1280, 720) }), 20); eq(errs(v), [], p); }
  eq(PARTS, ['home', 'lock', 'apps', 'set', 'news', 'user', 'psl']);
});
t('NXTheme : info.json conforme (Version 17, Target, ThemeName, Author)', () => {
  const info = JSON.parse(new TextDecoder().decode(sarcUnpack(yaz0Decode(buildNxtheme('lock', meta, {})))['info.json']));
  eq([info.Version, info.Target, info.ThemeName, info.Author], [17, 'lock', 'Test', 'moi']);
});
t('Validation : JPEG progressif, mauvaise taille, nom vide, icône interdite', () => {
  if (!errs(validateNxtheme(buildNxtheme('home', meta, { image: jpg(1280, 720, 0xc2) }))).some(m => m.includes('progressif'))) throw new Error('progressif non détecté');
  if (!errs(validateNxtheme(buildNxtheme('home', meta, { image: jpg(1920, 1080) }))).some(m => m.includes('1920x1080'))) throw new Error('taille non détectée');
  if (!errs(validateNxtheme(buildNxtheme('home', { ...meta, name: ' ' }, {}))).length) throw new Error('nom vide accepté');
  if (!errs(validateNxtheme(buildNxtheme('lock', meta, { icons: { album: png(64, 56) } }))).length) throw new Error('album accepté sur lock');
  if (!errs(validateNxtheme(buildNxtheme('home', meta, { icons: { album: png(64, 64) } }))).length) throw new Error('mauvaise taille d\'icône acceptée');
  eq(errs(validateNxtheme(buildNxtheme('home', meta, { icons: { album: png(64, 56) } }))), []);
  eq(errs(validateNxtheme(buildNxtheme('lock', meta, { icons: { lock: png(184, 168) } }))), []);
  if (!errs(validateNxtheme(buildNxtheme('lock', meta, { common: { Files: [] } }))).length) throw new Error('common.json accepté sur lock');
  if (!errs(validateNxtheme(Uint8Array.from([1, 2, 3, 4, 5]))).length) throw new Error('fichier corrompu accepté');
});
t('jpegInfo : dimensions', () => eq(jpegInfo(jpg(1280, 720)), { h: 720, w: 1280, progressive: false }));
t('Layout : patchs générés au format LayoutPatch', () => {
  const st = tabSt({ sys: { games: { ...SYS_DEF, dx: 10, dy: 20, bx: 100, by: 50, sx: 0.5, rot: 15 }, hud: { ...SYS_DEF, vis: false }, acc0: { ...SYS_DEF } } });
  const l = buildLayout('home', st, meta);
  eq(l.TargetName, 'ResidentMenu.szs'); eq(l.Files.length, 1); eq(l.Files[0].FileName, 'blyt/RdtBase.bflyt');
  const g = l.Files[0].Patches.find(p => p.PaneName === 'N_GameRoot');
  eq(g, { PaneName: 'N_GameRoot', Position: { X: 110, Y: 30, Z: 0 }, Scale: { X: 0.5, Y: 1 }, Rotation: { X: 0, Y: 0, Z: -15 } });
  eq(l.Files[0].Patches.find(p => p.PaneName === 'L_Hud'), { PaneName: 'L_Hud', Visible: false });
  eq(l.Files[0].Patches.length, 2, 'panneau non modifié exporté');
  eq(validateTab('home', st, meta).length, 1, 'avertissement origine');
});
t('Layout : aucun patch => null ; fusion avec un layout importé', () => {
  eq(buildLayout('home', tabSt({}), meta), null);
  const imp = { PatchName: 'Imp', Files: [{ FileName: 'blyt/RdtBase.bflyt', Patches: [{ PaneName: 'L_Hud', Scale: { X: 2, Y: 2 } }, { PaneName: 'N_Game', Visible: false }] }] };
  const l = buildLayout('home', tabSt({ imported: imp, sys: { hud: { ...SYS_DEF, vis: false } }, custom: [{ file: 'blyt/Hud.bflyt', pane: 'X_Perso' }] }), meta);
  eq(l.PatchName, 'Imp'); eq(l.Files[0].Patches[0], { PaneName: 'L_Hud', Scale: { X: 2, Y: 2 }, Visible: false }); eq(l.Files[0].Patches.length, 2);
  eq(imp.Files[0].Patches[0].Visible, undefined, 'import muté');
});
t('Cibles : fichiers szs attendus', () => eq(PARTS.map(p => TARGETS[p].szs), ['ResidentMenu.szs', 'Entrance.szs', 'Flaunch.szs', 'Set.szs', 'Notification.szs', 'MyPage.szs', 'Psl.szs']));
t('BFLYT : hiérarchie, positions absolues et lecture depuis un .szs', () => {
  const sec = (magic, body = []) => { const b = new Uint8Array(8 + body.length); b.set([...magic].map(c => c.charCodeAt(0))); new DataView(b.buffer).setUint32(4, b.length, true); b.set(body, 8); return b; };
  const pane = (magic, name, x, y, w, h, vis = 1, sx = 1) => { const b = new Uint8Array(0x4c), dv = new DataView(b.buffer); b[0] = vis; b.set([...name].map(c => c.charCodeAt(0)), 4); [x, y, 0, 0, 0, 0, sx, 1, w, h].forEach((v, i) => dv.setFloat32(0x24 + i * 4, v, true)); return sec(magic, b); };
  const secs = [pane('pan1', 'RootPane', 0, 0, 1280, 720), sec('pas1'), pane('pan1', 'N_A', 100, 50, 0, 0, 1, 2), sec('pas1'), pane('pic1', 'P_B', 10, -20, 40, 30, 0), sec('pae1'), pane('txt1', 'T_C', -640, 360, 200, 100), sec('pae1')];
  const len = 0x14 + secs.reduce((s, x) => s + x.length, 0), f = new Uint8Array(len), dv = new DataView(f.buffer);
  f.set([0x46, 0x4c, 0x59, 0x54]); dv.setUint16(4, 0xfeff, true); dv.setUint16(6, 0x14, true); dv.setUint32(12, len, true); dv.setUint16(0x10, secs.length, true);
  let o = 0x14; for (const s of secs) { f.set(s, o); o += s.length; }
  const p = parseBflyt(f);
  eq(p.map(x => [x.n, x.t, x.d]), [['RootPane', 'pan1', 0], ['N_A', 'pan1', 1], ['P_B', 'pic1', 2], ['T_C', 'txt1', 1]]);
  eq([p[2].x, p[2].y, p[2].v, p[2].rx, p[2].ry, p[2].rw, p[2].rh], [10, -20, false, 640 + 100 + 20 - 40, 360 - 50 + 20 - 15, 80, 30], 'P_B');
  eq([p[3].rx, p[3].ry], [-100, -50], 'T_C');
  eq(Object.keys(readSzsLayouts(yaz0Encode(sarcPack({ 'blyt/Test.bflyt': f, 'timg/x.bntx': rnd(9) })))), ['blyt/Test.bflyt']);
});
t('Home : chaque bouton d\'applet est un panneau supprimable (L_BtnNoti…)', () => {
  const l = buildLayout('home', tabSt({ sys: { ap_news: { ...SYS_DEF, vis: false }, ap_power: { ...SYS_DEF, sx: 1.5, sy: 1.5 } } }), meta), ps = l.Files[0].Patches;
  eq(ps.find(p => p.PaneName === 'L_BtnNoti'), { PaneName: 'L_BtnNoti', Visible: false }); eq(ps.find(p => p.PaneName === 'L_BtnPow').Scale, { X: 1.5, Y: 1.5 });
  eq(appletDefs(20).map(d => d.pane), ['L_BtnLR', 'L_BtnNoti', 'L_BtnShop', 'L_BtnPvr', 'L_BtnVgc', 'L_BtnSplay', 'L_BtnCtrl', 'L_BtnSet', 'L_BtnPow']); eq(appletDefs(10).length, 6);
  eq(buildLayout('lock', tabSt({ sys: { lnews: { ...SYS_DEF, vis: false } } }), meta).Files[0], { FileName: 'blyt/EntMain.bflyt', Patches: [{ PaneName: 'N_News', Visible: false }] });
});
t('Relecture : parseNxtheme retrouve manifeste, layout et icônes', () => {
  const r = parseNxtheme(buildNxtheme('home', meta, { image: jpg(1280, 720), layout: { PatchName: 'x', AuthorName: 'y', Files: [] }, icons: { album: png(64, 56), power: png(64, 56) } }));
  eq([r.info.Version, r.info.Target, r.info.ThemeName], [17, 'home', 'Test']); eq(Object.keys(r.files).sort(), ['album.png', 'image.jpg', 'info.json', 'layout.json', 'power.png']); eq(JSON.parse(r.layoutJson).PatchName, 'x');
  eq(Object.keys(parseNxtheme(buildNxtheme('lock', meta, { icons: { lock: png(184, 168) } })).files).sort(), ['info.json', 'lock.png']);
});
t('Zip du site : structure, tailles et CRC32', () => {
  const a = new TextEncoder().encode('bonjour'), b = rnd(3000), z = zip({ 'themes/T/home.nxtheme': a, 'themes/T/lock.nxtheme': b }), dv = new DataView(z.buffer);
  eq(dv.getUint32(0, true), 0x04034b50); eq(dv.getUint32(14, true), 0x8f9c0c14 >>> 0 === 0 ? 0 : dv.getUint32(14, true));
  const end = z.length - 22; eq(dv.getUint32(end, true), 0x06054b50); eq(dv.getUint16(end + 10, true), 2);
  let crc = ~0; for (const x of a) { crc ^= x; for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1; } eq(dv.getUint32(14, true), ~crc >>> 0, 'crc');
  eq(new TextDecoder().decode(z.subarray(30, 30 + 21)), 'themes/T/home.nxtheme'); eq(new TextDecoder().decode(z.subarray(51, 58)), 'bonjour');
});
t('Home : position des boutons d\'applets et du HUD étalonnée (ancien projet à origine 0 compris)', () => {
  const d = appletDefs(20).find(x => x.ap === 'album'), cx = d.x + 44;
  const l = buildLayout('home', tabSt({ sys: { ap_album: { ...SYS_DEF, dx: 396 - cx, dy: 54 - 551 }, hud: { ...SYS_DEF, dx: -470, dy: 308 } } }), meta), ps = l.Files[0].Patches;
  eq(ps.find(p => p.PaneName === 'L_BtnPvr').Position, { X: 396 - 640 - 12, Y: 18 + 497, Z: 0 }); eq(ps.find(p => p.PaneName === 'L_Hud').Position, { X: 108, Y: 0, Z: 0 });
  eq(validateTab('home', tabSt({ sys: { ap_album: { ...SYS_DEF, dx: 5 } } }), meta), []);
});
console.log(fail ? `\n${fail} test(s) en échec` : '\nTous les tests passent');
process.exit(fail ? 1 : 0);
