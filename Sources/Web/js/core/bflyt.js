// Lecture seule des fichiers de layout BFLYT (dump de la console) : noms, hiérarchie, position, échelle, taille des panneaux.
import { yaz0Decode, sarcUnpack } from './binary.js';
const PANES = ['pan1', 'pic1', 'txt1', 'wnd1', 'bnd1', 'prt1'];

export function parseBflyt(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = o => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  if (b.length < 0x14 || tag(0) !== 'FLYT') throw new Error('En-tête FLYT absent');
  const le = dv.getUint16(4, true) === 0xfeff, count = dv.getUint16(0x10, le), panes = [], stack = [];
  let o = dv.getUint16(6, le), parent = -1, last = -1;
  for (let i = 0; i < count && o + 8 <= b.length; i++) {
    const magic = tag(o), size = dv.getUint32(o + 4, le); if (size < 8) break;
    if (PANES.includes(magic) && size >= 0x54) {
      let e = o + 12; while (e < o + 36 && b[e]) e++;
      const f = k => dv.getFloat32(o + 0x2c + k * 4, le), org = b[o + 9];
      panes.push({ n: new TextDecoder().decode(b.subarray(o + 12, e)), t: magic, v: !!(b[o + 8] & 1), ox: org & 3, oy: (org >> 2) & 3, x: f(0), y: f(1), rot: f(5), sx: f(6), sy: f(7), w: f(8), h: f(9), p: parent });
      last = panes.length - 1;
    } else if (magic === 'pas1') { stack.push(parent); parent = last; }
    else if (magic === 'pae1') { last = parent; parent = stack.length ? stack.pop() : -1; }
    o += size;
  }
  // Rectangles écran absolus (1280x720, origine en haut à gauche) ; rotation des parents ignorée.
  for (const p of panes) {
    const pa = p.p >= 0 ? panes[p.p] : { ax: 0, ay: 0, asx: 1, asy: 1, av: true, d: -1 };
    p.ax = pa.ax + p.x * pa.asx; p.ay = pa.ay + p.y * pa.asy; p.asx = pa.asx * p.sx; p.asy = pa.asy * p.sy; p.av = pa.av && p.v; p.d = pa.d + 1;
    const w = Math.abs(p.w * p.asx), h = Math.abs(p.h * p.asy);
    p.rx = 640 + p.ax - (p.ox === 0 ? w / 2 : p.ox === 1 ? 0 : w); p.ry = 360 - p.ay - (p.oy === 0 ? h / 2 : p.oy === 1 ? 0 : h); p.rw = w; p.rh = h;
  }
  const r = v => Math.round(v * 100) / 100;
  return panes.map(p => ({ n: p.n, t: p.t, v: p.v, av: p.av, d: p.d, x: r(p.x), y: r(p.y), w: r(p.w), h: r(p.h), sx: r(p.sx), sy: r(p.sy), rx: r(p.rx), ry: r(p.ry), rw: r(p.rw), rh: r(p.rh) }));
}

// .szs (Yaz0 + SARC) -> { 'blyt/X.bflyt': [panneaux] }
export function readSzsLayouts(bytes) {
  const files = sarcUnpack(String.fromCharCode(...bytes.subarray(0, 4)) === 'Yaz0' ? yaz0Decode(bytes) : bytes), out = {};
  for (const k of Object.keys(files).sort()) if (/^blyt\/.+\.bflyt$/.test(k)) { try { out[k] = parseBflyt(files[k]); } catch { } }
  if (!Object.keys(out).length) throw new Error('Aucun fichier de layout (blyt/*.bflyt) dans cette archive.');
  return out;
}
